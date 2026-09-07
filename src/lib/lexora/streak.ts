import { todayKey, type StreakState } from "./types";
import { isDevMode } from "./dev";

/** Visual evolution of the streak: higher streaks look more special. */
export interface StreakTier {
  min: number;
  label: string;
  /** Classes for the pill (background + text + border). */
  pill: string;
  glow: string;
}

export const STREAK_TIERS: StreakTier[] = [
  {
    min: 0,
    label: "Empezando",
    pill: "border-border bg-muted text-muted-foreground",
    glow: "",
  },
  {
    min: 1,
    label: "En marcha",
    pill:
      "border-accent/50 bg-accent/20 text-accent-foreground dark:border-accent dark:bg-accent/35 dark:text-accent",
    glow: "shadow-[0_0_0_1px_hsl(var(--accent)/0.25)] dark:shadow-[0_0_0_2px_hsl(var(--accent)/0.45)]",
  },
  {
    min: 10,
    label: "Constante",
    pill:
      "border-success/50 bg-success/20 text-success dark:border-success dark:bg-success/35 dark:text-success-foreground",
    glow: "shadow-[0_0_0_1px_hsl(var(--success)/0.25)] dark:shadow-[0_0_0_2px_hsl(var(--success)/0.45)]",
  },
  {
    min: 30,
    label: "Imparable",
    pill:
      "border-primary/50 bg-primary/20 text-primary dark:border-primary dark:bg-primary/35 dark:text-primary-foreground",
    glow: "shadow-[0_0_0_1px_hsl(var(--primary)/0.25)] dark:shadow-[0_0_0_2px_hsl(var(--primary)/0.45)]",
  },
  {
    min: 50,
    label: "Fuego azul",
    pill: "border-0 bg-primary text-primary-foreground dark:ring-2 dark:ring-primary/40",
    glow: "shadow-streak",
  },
  {
    min: 100,
    label: "Élite",
    pill: "border-0 bg-accent-gradient text-accent-foreground dark:ring-2 dark:ring-accent/40",
    glow: "shadow-streak",
  },
  {
    min: 200,
    label: "Leyenda",
    pill: "border-0 bg-gradient-to-r from-fuchsia-500 to-violet-600 text-white dark:ring-2 dark:ring-fuchsia-300/40",
    glow: "shadow-streak",
  },
  {
    min: 400,
    label: "Mítico",
    pill:
      "border-0 bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-white dark:ring-2 dark:ring-amber-300/40",
    glow: "shadow-streak",
  },
  {
    min: 500,
    label: "Inmortal",
    pill:
      "border-0 bg-gradient-to-r from-cyan-300 via-sky-500 to-indigo-600 text-white dark:ring-2 dark:ring-cyan-300/40",
    glow: "shadow-streak",
  },
];

export const STREAK_MILESTONES = [10, 30, 50, 100, 200, 400, 500];

export function streakTier(days: number): StreakTier {
  let tier = STREAK_TIERS[0]!;
  for (const candidate of STREAK_TIERS) if (days >= candidate.min) tier = candidate;
  return tier;
}

export function nextMilestone(days: number): number | null {
  return STREAK_MILESTONES.find((m) => m > days) ?? null;
}

/** True when the chain broke: last activity is older than yesterday. */
export function isStreakLost(streak: StreakState): boolean {
  if (!streak.last_active || streak.current_streak < 1) return false;
  const yesterday = todayKey(new Date(Date.now() - 86400000));
  return streak.last_active < yesterday;
}

/* ---- Monthly streak recoveries (5 per month) ---- */

const RESTORE_KEY = "lexora.streak.restores.v1";
export const MONTHLY_RESTORES = 5;

function monthKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function readRestores(): { month: string; used: number } {
  if (typeof window === "undefined") return { month: monthKey(), used: 0 };
  try {
    const raw = window.localStorage.getItem(RESTORE_KEY);
    if (!raw) return { month: monthKey(), used: 0 };
    const parsed = JSON.parse(raw) as { month?: string; used?: number };
    if (parsed.month !== monthKey()) return { month: monthKey(), used: 0 };
    return { month: monthKey(), used: Number(parsed.used) || 0 };
  } catch {
    return { month: monthKey(), used: 0 };
  }
}

export function restoresLeft(): number {
  if (isDevMode()) return Number.POSITIVE_INFINITY;
  return Math.max(0, MONTHLY_RESTORES - readRestores().used);
}

export function consumeRestore(): boolean {
  if (isDevMode()) return true;
  const state = readRestores();
  if (state.used >= MONTHLY_RESTORES) return false;
  try {
    window.localStorage.setItem(
      RESTORE_KEY,
      JSON.stringify({ month: state.month, used: state.used + 1 }),
    );
  } catch {
    /* ignore */
  }
  return true;
}
