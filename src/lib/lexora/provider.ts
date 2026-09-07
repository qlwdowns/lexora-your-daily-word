export type AiProvider = "gemini" | "groq" | "openrouter";

export const AI_PROVIDERS: AiProvider[] = ["gemini", "groq", "openrouter"];

export const PROVIDER_INFO: Record<
  AiProvider,
  { label: string; hint: string; placeholder: string; where: string }
> = {
  gemini: {
    label: "Google Gemini",
    hint: "Clave gratuita de Google AI Studio.",
    placeholder: "AIza...",
    where: "Google AI Studio",
  },
  groq: {
    label: "Groq",
    hint: "Muy rápida y con cuota gratuita generosa.",
    placeholder: "gsk_...",
    where: "console.groq.com",
  },
  openrouter: {
    label: "OpenRouter",
    hint: "Muchos modelos, incluidos varios gratuitos.",
    placeholder: "sk-or-...",
    where: "openrouter.ai/keys",
  },
};

/** Models tried in order for each provider; the first one that works is remembered. */
export const PROVIDER_MODELS: Record<AiProvider, string[]> = {
  gemini: ["gemini-flash-latest", "gemini-2.5-flash", "gemini-2.0-flash", "gemini-1.5-flash"],
  groq: ["llama-3.3-70b-versatile", "openai/gpt-oss-20b", "llama-3.1-8b-instant"],
  openrouter: [
    "deepseek/deepseek-chat-v3.1:free",
    "meta-llama/llama-3.3-70b-instruct:free",
    "google/gemini-2.0-flash-exp:free",
  ],
};

const KEY = "lexora.provider.v1";
const DEFAULT_PROVIDER: AiProvider = "gemini";
const listeners = new Set<() => void>();

export function getProvider(): AiProvider {
  if (typeof window === "undefined") return DEFAULT_PROVIDER;
  const raw = window.localStorage.getItem(KEY);
  return AI_PROVIDERS.includes(raw as AiProvider) ? (raw as AiProvider) : DEFAULT_PROVIDER;
}

export function setProvider(provider: AiProvider): void {
  try {
    window.localStorage.setItem(KEY, provider);
  } catch {
    /* ignore */
  }
  listeners.forEach((fn) => fn());
}

export function onProviderChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
