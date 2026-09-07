import type { QuizQuestion, UserWord } from "./types";

/** Shuffle a copy of the list (Fisher-Yates). */
function shuffle<T>(list: T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const a = out[i] as T;
    const b = out[j] as T;
    out[i] = b;
    out[j] = a;
  }
  return out;
}

function pickDistractors<T>(pool: T[], count: number): T[] {
  return shuffle(pool).slice(0, count);
}

function gap(sentence: string, word: string): string | null {
  const re = new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\w*\\b`, "i");
  if (!re.test(sentence)) return null;
  return sentence.replace(re, "______");
}

/**
 * Build a practice test from the words the learner already saved.
 * No AI request is needed, so it also works offline and without an API key.
 */
export function buildPracticeTest(words: UserWord[], size = 10): QuizQuestion[] {
  const usable = words.filter((w) => w.word && w.data?.meaning_es);
  if (usable.length < 4) return [];

  const questions: QuizQuestion[] = [];

  for (const target of shuffle(usable)) {
    if (questions.length >= size) break;
    const others = usable.filter((w) => w.word !== target.word);
    const variants = ["meaning", "word", "gap"] as const;
    const kind = variants[Math.floor(Math.random() * variants.length)];

    let question = "";
    let correct = "";
    let options: string[] = [];

    if (kind === "meaning") {
      question = `¿Qué significa “${target.word}”?`;
      correct = target.data.meaning_es;
      options = [correct, ...pickDistractors(others, 3).map((w) => w.data.meaning_es)];
    } else if (kind === "word") {
      question = `¿Qué palabra significa “${target.data.meaning_es}”?`;
      correct = target.word;
      options = [correct, ...pickDistractors(others, 3).map((w) => w.word)];
    } else {
      const sentence = gap(target.data.example_en ?? "", target.word);
      if (!sentence) {
        question = `¿Qué significa “${target.word}”?`;
        correct = target.data.meaning_es;
        options = [correct, ...pickDistractors(others, 3).map((w) => w.data.meaning_es)];
      } else {
        question = `Completa la frase: “${sentence}”`;
        correct = target.word;
        options = [correct, ...pickDistractors(others, 3).map((w) => w.word)];
      }
    }

    const unique = Array.from(new Set(options.filter(Boolean)));
    if (unique.length < 4) continue;
    const finalOptions = shuffle(unique.slice(0, 4));
    const correctIndex = finalOptions.indexOf(correct);
    if (correctIndex < 0) continue;

    questions.push({
      question,
      options: finalOptions,
      correct_index: correctIndex,
      explanation: `“${target.word}” (${target.level}) significa ${target.data.meaning_es}. Ejemplo: ${target.data.example_en}`,
      word: target.word,
    });
  }

  return questions;
}
