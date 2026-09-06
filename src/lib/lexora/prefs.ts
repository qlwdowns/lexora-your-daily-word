import type { Level } from "./types";
import { ALL_LEVELS } from "./types";

const LEVELS_KEY = "lexora.levels.v1";
const DEFAULT_LEVELS: Level[] = ["B1", "B2"];

const listeners = new Set<() => void>();

export function getLevels(): Level[] {
  if (typeof window === "undefined") return DEFAULT_LEVELS;
  try {
    const raw = window.localStorage.getItem(LEVELS_KEY);
    if (!raw) return DEFAULT_LEVELS;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return DEFAULT_LEVELS;
    const clean = ALL_LEVELS.filter((l) => parsed.includes(l));
    return clean.length > 0 ? clean : DEFAULT_LEVELS;
  } catch {
    return DEFAULT_LEVELS;
  }
}

export function setLevels(levels: Level[]): void {
  const clean = ALL_LEVELS.filter((l) => levels.includes(l));
  const value = clean.length > 0 ? clean : DEFAULT_LEVELS;
  try {
    window.localStorage.setItem(LEVELS_KEY, JSON.stringify(value));
  } catch {
    /* ignore */
  }
  listeners.forEach((fn) => fn());
}

export function hasChosenLevels(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean(window.localStorage.getItem(LEVELS_KEY));
}

export function onLevelsChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
