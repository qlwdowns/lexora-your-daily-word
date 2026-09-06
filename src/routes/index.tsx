import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { PartyPopper, RefreshCw, Sparkles } from "lucide-react";
import { AppShell } from "@/components/lexora/AppShell";
import { WordCard, WordCardSkeleton } from "@/components/lexora/WordCard";
import { StreakPill } from "@/components/lexora/StreakPill";
import { NeedsKeyNotice } from "@/components/lexora/NeedsKeyNotice";
import { Button } from "@/components/ui/button";
import { useLexora } from "@/hooks/useLexora";
import { GeminiError, generateDailyWord } from "@/lib/lexora/gemini";
import { publishWidgetWord } from "@/lib/lexora/widget";
import { isWeekend, todayKey, type UserWord, type WordData } from "@/lib/lexora/types";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Lexora — Tu palabra de inglés de hoy" },
      {
        name: "description",
        content:
          "Aprende una palabra útil de inglés cada día con Lexora: audio, ejemplos, sinónimos y repaso inteligente.",
      },
      { property: "og:title", content: "Lexora — Tu palabra. Cada día." },
      {
        property: "og:description",
        content: "Una palabra útil de inglés al día, con audio, repaso y retos de fin de semana.",
      },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const { store, loading: authLoading } = useLexora();
  const [word, setWord] = useState<WordData | null>(null);
  const [words, setWords] = useState<UserWord[]>([]);
  const [streak, setStreak] = useState(0);
  const [hasKey, setHasKey] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [celebrate, setCelebrate] = useState(false);

  const day = todayKey();
  const existing = word ? words.find((w) => w.word === word.word) : undefined;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [key, list, streakState, daily] = await Promise.all([
        store.getApiKey(),
        store.listWords(),
        store.getStreak(),
        store.getDailyWord(day),
      ]);
      setHasKey(Boolean(key));
      setWords(list);
      setStreak(streakState.current_streak);

      if (daily) {
        setWord(daily);
        void publishWidgetWord(daily);
        return;
      }
      if (!key) {
        setWord(null);
        return;
      }
      const exclusions = list.map((w) => w.word);
      const generated = await generateDailyWord(key, exclusions);
      await store.saveDailyWord(day, generated);
      setWord(generated);
      void publishWidgetWord(generated);
    } catch (err) {
      setWord(null);
      setError(
        err instanceof GeminiError ? err.message : "No pudimos preparar tu palabra de hoy.",
      );
    } finally {
      setLoading(false);
    }
  }, [store, day]);

  useEffect(() => {
    if (authLoading) return;
    void load();
  }, [authLoading, load]);

  const act = async (status: "learned" | "known") => {
    if (!word) return;
    setBusy(true);
    try {
      await store.saveWord(word, status);
      const next = await store.touchStreak();
      setStreak(next.current_streak);
      setWords(await store.listWords());
      setCelebrate(true);
      window.setTimeout(() => setCelebrate(false), 2200);
      toast.success(
        status === "learned"
          ? `¡"${word.word}" guardada en Mis palabras!`
          : `"${word.word}" va a "Ya las sabía".`,
      );
    } catch {
      toast.error("No pudimos guardar la palabra. Inténtalo otra vez.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
            LEXORA
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">Tu palabra. Cada día.</p>
        </div>
        <StreakPill streak={streak} />
      </header>

      {isWeekend() && (
        <Link
          to="/reto"
          className="bg-accent-gradient animate-rise mb-5 flex items-center justify-between gap-3 rounded-2xl px-5 py-4 text-accent-foreground shadow-card transition-transform hover:scale-[1.01]"
        >
          <div>
            <p className="font-display text-base font-bold">Weekend Challenge disponible</p>
            <p className="text-sm opacity-85">10 preguntas con tus palabras. ¡Vamos!</p>
          </div>
          <Sparkles className="h-6 w-6" />
        </Link>
      )}

      {loading || authLoading ? (
        <WordCardSkeleton />
      ) : hasKey === false && !word ? (
        <NeedsKeyNotice />
      ) : error ? (
        <div className="card-surface animate-rise px-6 py-10 text-center">
          <h2 className="font-display text-xl font-bold">No se pudo generar la palabra</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">{error}</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Button onClick={() => void load()} className="rounded-xl">
              <RefreshCw className="mr-1 h-4 w-4" />
              Intentar de nuevo
            </Button>
            <Button asChild variant="secondary" className="rounded-xl">
              <Link to="/ajustes">Revisar mi clave</Link>
            </Button>
          </div>
        </div>
      ) : word ? (
        <div className="relative">
          {celebrate && (
            <div className="animate-pop-in pointer-events-none absolute inset-x-0 -top-3 z-10 flex justify-center">
              <span className="flex items-center gap-2 rounded-full bg-success px-4 py-2 text-sm font-semibold text-success-foreground shadow-glow">
                <PartyPopper className="h-4 w-4" />
                ¡Bien hecho!
              </span>
            </div>
          )}
          <WordCard
            word={word}
            status={existing ? existing.status : "new"}
            favorite={existing?.favorite ?? false}
            busy={busy}
            onLearn={() => void act("learned")}
            onKnown={() => void act("known")}
            onToggleFavorite={
              existing
                ? async () => {
                    await store.toggleFavorite(word.word);
                    setWords(await store.listWords());
                  }
                : undefined
            }
          />
          {existing && (
            <div className="mt-5 flex flex-wrap gap-2">
              <Button asChild variant="secondary" className="rounded-xl">
                <Link to="/mis-palabras">Ver mis palabras</Link>
              </Button>
              <Button asChild variant="ghost" className="rounded-xl">
                <Link to="/repasar">Repasar ahora</Link>
              </Button>
            </div>
          )}
        </div>
      ) : (
        <NeedsKeyNotice />
      )}
    </AppShell>
  );
}
