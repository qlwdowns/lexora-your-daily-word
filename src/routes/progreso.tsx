import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Award, BookMarked, Check, Flame, Target } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppShell } from "@/components/lexora/AppShell";
import { Skeleton } from "@/components/ui/skeleton";
import { useLexora } from "@/hooks/useLexora";
import { ALL_LEVELS, type StreakState, type TestResult, type UserWord } from "@/lib/lexora/types";
import { rankProgress } from "@/lib/lexora/rank";
import { streakTier } from "@/lib/lexora/streak";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/progreso")({
  head: () => ({
    meta: [
      { title: "Progreso — Lexora" },
      {
        name: "description",
        content: "Tus estadísticas en Lexora: palabras aprendidas, rachas, niveles y resultados.",
      },
      { property: "og:title", content: "Progreso — Lexora" },
      {
        property: "og:description",
        content: "Mira tus rachas, niveles y resultados de los retos en Lexora.",
      },
    ],
  }),
  component: ProgressPage,
});

function StatCard({
  icon: Icon,
  label,
  value,
  tone = "primary",
}: {
  icon: typeof Flame;
  label: string;
  value: string | number;
  tone?: "primary" | "accent" | "success";
}) {
  const toneClass =
    tone === "accent"
      ? "bg-accent/20 text-accent-foreground"
      : tone === "success"
        ? "bg-success/20 text-success"
        : "bg-secondary text-primary";
  return (
    <div className="card-surface animate-rise flex items-center gap-3 px-4 py-4">
      <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${toneClass}`}>
        <Icon className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <p className="font-display text-2xl font-extrabold leading-none">{value}</p>
        <p className="truncate text-xs text-muted-foreground">{label}</p>
      </div>
    </div>
  );
}

function ProgressPage() {
  const { store, loading: authLoading } = useLexora();
  const [words, setWords] = useState<UserWord[]>([]);
  const [tests, setTests] = useState<TestResult[]>([]);
  const [streak, setStreak] = useState<StreakState>({
    current_streak: 0,
    best_streak: 0,
    last_active: null,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading) return;
    void (async () => {
      setLoading(true);
      try {
        const [w, t, s] = await Promise.all([
          store.listWords(),
          store.listTests(),
          store.getStreak(),
        ]);
        setWords(w);
        setTests(t);
        setStreak(s);
      } finally {
        setLoading(false);
      }
    })();
  }, [store, authLoading]);

  const learned = words.filter((w) => w.status === "learned");
  const known = words.filter((w) => w.status === "known");
  const levelData = ALL_LEVELS.map((level, i) => ({
    level,
    total: words.filter((w) => w.level === level).length,
    fill: `var(--color-chart-${(i % 5) + 1})`,
  }));
  const rank = rankProgress(learned.length, tests.length);
  const average =
    tests.length > 0
      ? Math.round(
          (tests.reduce((sum, t) => sum + (t.total ? t.score / t.total : 0), 0) / tests.length) *
            100,
        )
      : 0;
  const testChart = [...tests]
    .slice(0, 8)
    .reverse()
    .map((t, i) => ({
      name: `#${i + 1}`,
      score: t.total ? Math.round((t.score / t.total) * 100) : 0,
    }));

  if (loading || authLoading) {
    return (
      <AppShell>
        <Skeleton className="mb-5 h-9 w-40" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-[76px] rounded-2xl" />
          ))}
        </div>
        <Skeleton className="mt-5 h-64 rounded-2xl" />
      </AppShell>
    );
  }

  return (
    <AppShell>
      <header className="mb-5">
        <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Progreso</h1>
        <p className="mt-1 text-sm text-muted-foreground">Tu constancia, en números.</p>
      </header>

      <section className="card-surface animate-rise mb-4 px-5 py-5 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className={cn(
                "flex h-12 w-12 items-center justify-center rounded-2xl text-xl",
                rank.rank.className,
              )}
            >
              {rank.rank.emoji}
            </span>
            <div>
              <p className="block-label">Tu rango</p>
              <p className="font-display text-xl font-extrabold">{rank.rank.name}</p>
            </div>
          </div>
          <div
            className={cn(
              "rounded-full border px-3 py-1.5 text-xs font-semibold",
              streakTier(streak.current_streak).pill,
            )}
          >
            Racha {streak.current_streak} · {streakTier(streak.current_streak).label}
          </div>
        </div>
        {rank.next ? (
          <div className="mt-4">
            <Progress value={rank.percent} className="h-2" />
            <p className="mt-2 text-xs text-muted-foreground">
              {rank.remaining} {rank.remaining === 1 ? "palabra" : "palabras"} para llegar a{" "}
              <span className="font-semibold text-foreground">{rank.next.name}</span>
            </p>
          </div>
        ) : (
          <p className="mt-4 text-xs text-muted-foreground">
            Has alcanzado el rango máximo. ¡Impresionante!
          </p>
        )}
      </section>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <StatCard icon={BookMarked} label="Palabras aprendidas" value={learned.length} />
        <StatCard icon={Check} label="Ya las sabía" value={known.length} tone="success" />
        <StatCard icon={Flame} label="Racha actual" value={streak.current_streak} tone="accent" />
        <StatCard icon={Award} label="Mejor racha" value={streak.best_streak} tone="accent" />
        <StatCard icon={Target} label="Tests realizados" value={tests.length} />
        <StatCard icon={Target} label="Promedio de tests" value={`${average}%`} tone="success" />
      </div>

      <section className="card-surface animate-rise mt-5 px-4 py-5 sm:px-6">
        <h2 className="font-display text-lg font-bold">Palabras por nivel</h2>
        <div className="mt-4 h-56">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={levelData}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
              <XAxis dataKey="level" stroke="var(--color-muted-foreground)" fontSize={12} />
              <YAxis stroke="var(--color-muted-foreground)" fontSize={12} allowDecimals={false} />
              <Tooltip
                contentStyle={{
                  background: "var(--color-popover)",
                  border: "1px solid var(--color-border)",
                  borderRadius: "12px",
                  color: "var(--color-popover-foreground)",
                }}
              />
              <Bar dataKey="total" radius={[8, 8, 0, 0]}>
                {levelData.map((entry) => (
                  <Cell key={entry.level} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="card-surface animate-rise mt-4 px-4 py-5 sm:px-6">
        <h2 className="font-display text-lg font-bold">Resultados de los retos</h2>
        {testChart.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">
            Aún no has hecho ningún reto. El Weekend Challenge se abre sábado y domingo.
          </p>
        ) : (
          <div className="mt-4 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={testChart}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="var(--color-border)"
                  vertical={false}
                />
                <XAxis dataKey="name" stroke="var(--color-muted-foreground)" fontSize={12} />
                <YAxis domain={[0, 100]} stroke="var(--color-muted-foreground)" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    background: "var(--color-popover)",
                    border: "1px solid var(--color-border)",
                    borderRadius: "12px",
                    color: "var(--color-popover-foreground)",
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="score"
                  stroke="var(--color-chart-1)"
                  strokeWidth={3}
                  dot={{ r: 4, fill: "var(--color-chart-1)" }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>
    </AppShell>
  );
}
