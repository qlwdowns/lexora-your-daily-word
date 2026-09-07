import type { Level, QuizQuestion, WordData } from "./types";
import { getProvider, PROVIDER_INFO, PROVIDER_MODELS, type AiProvider } from "./provider";

/** Remembered per provider: the first model the key can actually use. */
const preferredModels: Partial<Record<AiProvider, string>> = {};
const GEMINI_ENDPOINT = (model: string) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
const CHAT_ENDPOINT: Record<Exclude<AiProvider, "gemini">, string> = {
  groq: "https://api.groq.com/openai/v1/chat/completions",
  openrouter: "https://openrouter.ai/api/v1/chat/completions",
};

export class GeminiError extends Error {
  kind: "missing_key" | "invalid_key" | "quota" | "network" | "invalid_response";
  constructor(kind: GeminiError["kind"], message: string) {
    super(message);
    this.kind = kind;
    this.name = "GeminiError";
  }
}


const LEVEL_GUIDE: Record<Level, string> = {
  A1: "A1: very basic, high-frequency everyday words a complete beginner needs (family, food, routines, simple verbs and adjectives).",
  A2: "A2: simple but slightly wider everyday vocabulary (travel, shopping, work basics, feelings, common phrasal verbs).",
  B1: "B1: solid intermediate vocabulary for daily conversation, study and work.",
  B2: "B2: upper-intermediate vocabulary used in media, discussion and professional contexts.",
  C1: "C1: advanced but still natural vocabulary used by educated native speakers.",
};

/** Internal instructions are built from the levels the learner picked in Settings. */
export function buildWordPrompt(levels: Level[]): string {
  const chosen = levels.length > 0 ? levels : (["B1", "B2"] as Level[]);
  const list = chosen.join(", ");
  const guide = chosen.map((l) => `- ${LEVEL_GUIDE[l]}`).join("\n");
  const single = chosen.length === 1;
  return `You are the vocabulary engine for Lexora, an English vocabulary app for Spanish speakers.

Generate exactly ONE genuinely useful English word.
Allowed CEFR levels: ${list}.
${single ? `The word MUST be ${chosen[0]} level.` : `The word MUST belong to one of these levels: ${list}. Rotate between them across days.`}
Never generate a word from a level that is not in that list.

Level meanings:
${guide}

The word must be genuinely useful in real conversations, writing, media, studying,
work and everyday communication.

Avoid:
- words outside the allowed levels
- extremely obscure or archaic vocabulary
- words from the exclusion list

Never select an excluded word.
Priority: UTILITY > NATURALNESS > DIFFICULTY.

CRITICAL level consistency: the example sentence and every collocation must use
ONLY vocabulary and grammar at or below the word's own level. An A1 or A2 word must
appear in a very simple sentence with basic everyday words (no B2/C1 vocabulary
around it). A B1/B2 word uses intermediate but natural language. Only a C1 word may
sit in an advanced sentence. The same rule applies to synonyms: keep them close to
the word's level so the learner can actually understand them.

Return JSON only, with these fields:
word, pronunciation (IPA between slashes), part_of_speech, level (one of ${list}),
meaning_es, definition_en, definition_es, example_en, example_es, synonyms (array of strings),
common_collocations (array of strings), why_useful, difficulty (integer 1-10).
definition_es is a natural Spanish translation of definition_en.
meaning_es, definition_es, example_es and why_useful must be in Spanish; everything else in English.`;
}

async function requestModel(
  provider: AiProvider,
  apiKey: string,
  model: string,
  prompt: string,
): Promise<Response> {
  const label = PROVIDER_INFO[provider].label;
  try {
    if (provider === "gemini") {
      return await fetch(GEMINI_ENDPOINT(model), {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { temperature: 1, responseMimeType: "application/json" },
        }),
      });
    }
    return await fetch(CHAT_ENDPOINT[provider], {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        messages: [{ role: "user", content: prompt }],
        temperature: 1,
        response_format: { type: "json_object" },
      }),
    });
  } catch {
    throw new GeminiError("network", `No se pudo conectar con ${label}. Revisa tu conexión.`);
  }
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Providers return 429/5xx when the model is momentarily overloaded or rate limited. */
const isOverloaded = (status: number) => status === 429 || status >= 500;

async function extractText(provider: AiProvider, res: Response): Promise<string> {
  if (provider === "gemini") {
    const json = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    return json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  }
  const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  return json.choices?.[0]?.message?.content ?? "";
}

async function callGemini(apiKey: string, prompt: string): Promise<string> {
  const provider = getProvider();
  const label = PROVIDER_INFO[provider].label;
  if (!apiKey) throw new GeminiError("missing_key", `No hay API key de ${label} configurada.`);

  const models = PROVIDER_MODELS[provider];
  const remembered = preferredModels[provider];
  const candidates = remembered ? [remembered, ...models.filter((m) => m !== remembered)] : models;
  let res: Response | null = null;
  let used = "";
  let lastStatus = 0;

  for (const model of candidates) {
    let attempt: Response | null = null;
    // A rate limit (429) means the key has no quota left: stop right away so we
    // never burn extra requests. Only a real server overload (5xx) is retried,
    // and just once, with a short pause.
    for (let tries = 0; tries < 2; tries += 1) {
      attempt = await requestModel(provider, apiKey, model, prompt);
      if (attempt.status === 429) {
        throw new GeminiError("quota", `Has alcanzado el límite de tu API key de ${label}.`);
      }
      if (attempt.status < 500) break;
      lastStatus = attempt.status;
      if (tries < 1) await wait(1200);
    }
    if (!attempt) continue;
    if (attempt.status === 404) continue; // model not available for this key
    if (isOverloaded(attempt.status)) continue; // try the next model instead
    res = attempt;
    used = model;
    break;
  }


  if (!res) {
    if (lastStatus === 429) {
      throw new GeminiError("quota", `Has alcanzado el límite de tu API key de ${label}.`);
    }
    if (lastStatus >= 500) {
      throw new GeminiError(
        "network",
        `Los servidores de ${label} están saturados ahora mismo. Inténtalo en unos segundos.`,
      );
    }
    throw new GeminiError(
      "network",
      `Tu clave no tiene acceso a los modelos disponibles de ${label}. Crea una clave nueva en ${PROVIDER_INFO[provider].where}.`,
    );
  }

  if (!res.ok) {
    if (res.status === 400 || res.status === 401 || res.status === 403) {
      throw new GeminiError("invalid_key", `La API key de ${label} no es válida o no tiene permisos.`);
    }
    throw new GeminiError("network", `${label} respondió con un error (${res.status}).`);
  }

  preferredModels[provider] = used;

  const text = await extractText(provider, res);
  if (!text.trim())
    throw new GeminiError("invalid_response", `${label} devolvió una respuesta vacía.`);
  return text;
}


function parseJson(raw: string): unknown {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/, "")
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.search(/[[{]/);
    const end = Math.max(cleaned.lastIndexOf("}"), cleaned.lastIndexOf("]"));
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        /* fallthrough */
      }
    }
    throw new GeminiError("invalid_response", "La respuesta de Gemini no es un JSON válido.");
  }
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is string => typeof v === "string" && v.trim().length > 0).slice(0, 6);
}

export function validateWord(input: unknown): WordData {
  if (typeof input !== "object" || input === null) {
    throw new GeminiError("invalid_response", "La palabra recibida no tiene el formato esperado.");
  }
  const o = input as Record<string, unknown>;
  const str = (key: string): string =>
    typeof o[key] === "string" ? (o[key] as string).trim() : "";
  const word = str("word");
  const required = ["word", "meaning_es", "definition_en", "example_en", "example_es"];
  for (const key of required) {
    if (!str(key)) {
      throw new GeminiError("invalid_response", "La palabra recibida está incompleta.");
    }
  }
  if (!/^[a-zA-Z][a-zA-Z' -]{1,30}$/.test(word)) {
    throw new GeminiError("invalid_response", "La palabra recibida no es válida.");
  }
  const levelRaw = str("level").toUpperCase();
  const level = (["A1", "A2", "B1", "B2", "C1"] as const).includes(levelRaw as Level)
    ? (levelRaw as Level)
    : "B2";
  const difficultyRaw = Number(o["difficulty"]);
  const difficulty = Number.isFinite(difficultyRaw)
    ? Math.min(10, Math.max(1, Math.round(difficultyRaw)))
    : 5;

  return {
    word: word.toLowerCase(),
    pronunciation: str("pronunciation") || `/${word.toLowerCase()}/`,
    part_of_speech: str("part_of_speech") || "word",
    level,
    meaning_es: str("meaning_es"),
    definition_en: str("definition_en"),
    ...(str("definition_es") ? { definition_es: str("definition_es") } : {}),
    example_en: str("example_en"),
    example_es: str("example_es"),
    synonyms: asStringArray(o["synonyms"]),
    common_collocations: asStringArray(o["common_collocations"]),
    why_useful: str("why_useful") || "Palabra frecuente en conversaciones y textos reales.",
    difficulty,
  };
}

/** Translate a single English definition into natural Spanish (for older words without definition_es). */
export async function translateDefinition(apiKey: string, definitionEn: string): Promise<string> {
  const prompt = `Translate this English dictionary definition into natural, simple Spanish. Reply with JSON only: {"translation": "..."}\n\n${definitionEn}`;
  const raw = await callGemini(apiKey, prompt);
  // callGemini forces JSON responses, so handle both {"translation": "..."} and a bare JSON string.
  try {
    const parsed = parseJson(raw);
    if (typeof parsed === "string" && parsed.trim()) return parsed.trim();
    if (parsed && typeof parsed === "object") {
      const values = Object.values(parsed as Record<string, unknown>).filter(
        (v): v is string => typeof v === "string" && v.trim().length > 0,
      );
      const longest = values.sort((a, b) => b.length - a.length)[0];
      if (longest) return longest.trim();
    }
  } catch {
    /* fall through to raw cleanup */
  }
  const cleaned = raw.replace(/^["'\s]+|["'\s]+$/g, "").trim();
  if (!cleaned) throw new GeminiError("invalid_response", "Gemini devolvió una traducción vacía.");
  return cleaned;
}

export async function generateDailyWord(
  apiKey: string,
  exclusions: string[],
  levels: Level[] = ["B1", "B2"],
): Promise<WordData> {
  const unique = Array.from(new Set(exclusions.map((w) => w.toLowerCase()))).filter(Boolean);
  const list = unique.slice(0, 400).join(", ");
  const prompt = `${buildWordPrompt(levels)}\n\nExclusion list — words the learner already knows, already learned or already received. NEVER return any of these: ${list || "(empty)"}\nRandom seed: ${Math.random().toString(36).slice(2)}`;
  const raw = await callGemini(apiKey, prompt);
  const word = validateWord(parseJson(raw));
  if (unique.includes(word.word)) {
    const retry = await callGemini(
      apiKey,
      `${prompt}\nThe word "${word.word}" is excluded. Return a different one.`,
    );
    const second = validateWord(parseJson(retry));
    if (unique.includes(second.word)) {
      throw new GeminiError("invalid_response", "Gemini repitió una palabra ya conocida.");
    }
    return second;
  }
  return word;
}

export async function testApiKey(apiKey: string): Promise<boolean> {
  const raw = await callGemini(apiKey, 'Return JSON only: {"ok": true}');
  const parsed = parseJson(raw) as Record<string, unknown>;
  return Boolean(parsed && "ok" in parsed);
}

export async function generateQuiz(
  apiKey: string,
  words: { word: string; meaning_es: string; level: string }[],
): Promise<QuizQuestion[]> {
  const pool = words
    .slice(0, 20)
    .map((w) => `${w.word} (${w.level}) = ${w.meaning_es}`)
    .join("; ");
  const prompt = `You are the quiz engine for Lexora, an English vocabulary app for Spanish speakers.
Create exactly 10 multiple-choice questions using ONLY words the learner has already seen: ${pool}.
Use a different target word in every question, and respect each word's level.
Mix question types: meaning in context, best collocation, correct usage in a sentence,
and choosing the word that fits a gap. Never ask about a word outside the list.
Distractors must be plausible, similar in register, and never obviously wrong.
Return JSON only: an array of 10 objects with fields:
question (string), options (array of exactly 4 strings), correct_index (0-3),
explanation (2 short sentences in Spanish: why the right option is right AND a tiny usage tip),
word (the target English word).`;
  const raw = await callGemini(apiKey, prompt);
  const parsed = parseJson(raw);
  const arr = Array.isArray(parsed)
    ? parsed
    : Array.isArray((parsed as Record<string, unknown>)?.["questions"])
      ? ((parsed as Record<string, unknown>)["questions"] as unknown[])
      : [];
  const questions: QuizQuestion[] = [];
  for (const item of arr) {
    if (typeof item !== "object" || item === null) continue;
    const o = item as Record<string, unknown>;
    const options = asStringArray(o["options"]);
    const idx = Number(o["correct_index"]);
    if (
      typeof o["question"] !== "string" ||
      options.length !== 4 ||
      !Number.isInteger(idx) ||
      idx < 0 ||
      idx > 3
    ) {
      continue;
    }
    questions.push({
      question: o["question"],
      options,
      correct_index: idx,
      explanation: typeof o["explanation"] === "string" ? o["explanation"] : "",
      word: typeof o["word"] === "string" ? o["word"] : "",
    });
  }
  if (questions.length < 4) {
    throw new GeminiError("invalid_response", "Gemini no devolvió preguntas válidas.");
  }
  return questions.slice(0, 10);
}
