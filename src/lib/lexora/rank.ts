/** User ranks: they grow with what the learner actually learns, no separate XP. */
export interface Rank {
  name: string;
  min: number;
  /** Tailwind classes for the badge, both themes friendly. */
  className: string;
  emoji: string;
}

export const RANKS: Rank[] = [
  { name: "Beginner Learner", min: 0, className: "bg-secondary text-primary", emoji: "🌱" },
  { name: "Curious Learner", min: 10, className: "bg-primary/15 text-primary", emoji: "🔍" },
  {
    name: "Vocabulary Learner",
    min: 30,
    className: "bg-accent/20 text-accent-foreground",
    emoji: "📚",
  },
  { name: "Confident Learner", min: 60, className: "bg-success/20 text-success", emoji: "💬" },
  {
    name: "Advanced Learner",
    min: 120,
    className: "bg-chart-2/20 text-chart-2",
    emoji: "🚀",
  },
  { name: "Word Master", min: 250, className: "bg-chart-4/20 text-chart-4", emoji: "🏆" },
  {
    name: "Lexora Legend",
    min: 500,
    className: "bg-accent-gradient text-accent-foreground",
    emoji: "👑",
  },
];

export interface RankProgress {
  rank: Rank;
  next: Rank | null;
  learned: number;
  /** 0-100 towards the next rank. */
  percent: number;
  remaining: number;
}

/** Rank comes from learned words plus a small bonus for finished quizzes. */
export function rankProgress(learnedWords: number, tests = 0): RankProgress {
  const score = learnedWords + Math.min(tests, 20);
  let rank = RANKS[0]!;
  for (const candidate of RANKS) if (score >= candidate.min) rank = candidate;
  const nextIndex = RANKS.indexOf(rank) + 1;
  const next = RANKS[nextIndex] ?? null;
  if (!next) return { rank, next: null, learned: score, percent: 100, remaining: 0 };
  const span = next.min - rank.min;
  const done = score - rank.min;
  return {
    rank,
    next,
    learned: score,
    percent: Math.min(100, Math.round((done / span) * 100)),
    remaining: Math.max(0, next.min - score),
  };
}
