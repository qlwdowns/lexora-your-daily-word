import type { StreakState, TestResult, UserWord, WordData } from "./types";

/** Shape of the on-device copy: used for guests and as the offline mirror. */
export interface LocalState {
  daily: Record<string, WordData>;
  words: UserWord[];
  tests: TestResult[];
  streak: StreakState;
  used?: string[];
}

export function emptyLocal(): LocalState {
  return {
    daily: {},
    words: [],
    tests: [],
    streak: { current_streak: 0, best_streak: 0, last_active: null },
  };
}

export function readLocal(key: string): LocalState {
  if (typeof window === "undefined") return emptyLocal();
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return emptyLocal();
    return { ...emptyLocal(), ...(JSON.parse(raw) as Partial<LocalState>) } as LocalState;
  } catch {
    return emptyLocal();
  }
}

export function writeLocal(key: string, state: LocalState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(state));
  } catch {
    /* storage full or unavailable */
  }
}

export function patchLocal(key: string, patch: Partial<LocalState>): void {
  writeLocal(key, { ...readLocal(key), ...patch });
}

export function mirrorKey(userId: string): string {
  return `lexora.mirror.${userId}`;
}
