export type Level = "A1" | "A2" | "B1" | "B2" | "C1";

export const ALL_LEVELS: Level[] = ["A1", "A2", "B1", "B2", "C1"];

export const LEVEL_LABELS: Record<Level, string> = {
  A1: "Primeros pasos",
  A2: "Básico",
  B1: "Intermedio",
  B2: "Intermedio alto",
  C1: "Avanzado",
};

export interface WordData {
  word: string;
  pronunciation: string;
  part_of_speech: string;
  level: Level;
  meaning_es: string;
  definition_en: string;
  /** Traducción al español de la definición (opcional en palabras antiguas). */
  definition_es?: string;
  example_en: string;
  example_es: string;
  synonyms: string[];
  common_collocations: string[];
  why_useful: string;
  difficulty: number;
}

export type WordStatus = "learned" | "known";

export interface UserWord {
  word: string;
  status: WordStatus;
  level: Level;
  difficulty: number;
  favorite: boolean;
  data: WordData;
  review_stage: number;
  review_at: string | null;
  created_at: string;
}

export interface TestResult {
  id: string;
  score: number;
  total: number;
  weak_words: string[];
  created_at: string;
}

export interface StreakState {
  current_streak: number;
  best_streak: number;
  last_active: string | null;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correct_index: number;
  explanation: string;
  word: string;
}

export function todayKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function isWeekend(d = new Date()): boolean {
  const day = d.getDay();
  return day === 0 || day === 6;
}
