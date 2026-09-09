import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { BookOpen, CloudOff, Flame, PartyPopper, RefreshCw, Sparkles } from "lucide-react";
import { AppShell } from "@/components/lexora/AppShell";
import { WordCard, WordCardSkeleton } from "@/components/lexora/WordCard";
import { StreakPill } from "@/components/lexora/StreakPill";
import { NeedsKeyNotice } from "@/components/lexora/NeedsKeyNotice";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useLexora } from "@/hooks/useLexora";
import { GeminiError, generateDailyWord } from "@/lib/lexora/gemini";
import { publishWidgetWord } from "@/lib/lexora/widget";
import { isWeekend, todayKey, type UserWord, type WordData } from "@/lib/lexora/types";
import { getLevels, onLevelsChange } from "@/lib/lexora/prefs";
import { isStreakLost, consumeRestore, restoresLeft } from "@/lib/lexora/streak";
import { pendingCount } from "@/lib/lexora/offline";
import { rankProgress } from "@/lib/lexora/rank";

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
  const { store, session, loading: authLoading } = useLexora();
  const [word, setWord] = useState<WordData | null>(null);
  const [words, setWords] = useState<UserWord[]>([]);
  const [yesterdayWord, setYesterdayWord] = useState<WordData | null>(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [streak, setStreak] = useState(0);
  const [hasKey, setHasKey] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [celebrate, setCelebrate] = useState(false);
  const [lostStreak, setLostStreak] = useState(false);
  const [restores, setRestores] = useState(0);
  const [activeToday, setActiveToday] = useState(true);
  const [pending, setPending] = useState(0);
  const [learnedCount, setLearnedCount] = useState(0);
  const generatingRef = useRef(false);
  const generatedDayRef = useRef<string | null>(null);

  const day = todayKey();
  const yesterdayDay = todayKey(new Date(Date.now() - 86400000));
  const existing = word ? words.find((w) => w.word === word.word) : undefined;
  const yesterdayExisting = yesterdayWord
    ? words.find((w) => w.word === yesterdayWord.word)
    : undefined;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [key, list, streakState, daily, yesterday] = await Promise.all([
        store.getApiKey(),
        store.listWords(),
        store.getStreak(),
        store.getDailyWord(day),
        store.getDailyWord(yesterdayDay),
      ]);
      setYesterdayWord(yesterday);
      setHasKey(Boolean(key));
      setWords(list);
      setStreak(streakState.current_streak);
      setLearnedCount(list.filter((w) => w.status === "learned").length);
      setLostStreak(isStreakLost(streakState));
      setActiveToday(streakState.last_active === day);
      setRestores(restoresLeft());
      setPending(pendingCount(session?.user.id ?? null));

      if (daily) {
        setWord(daily);
        void publishWidgetWord(daily);
        return;
      }
      if (!key) {
        setWord(null);
        return;
      }
      // Only ever one generation per day and never two at the same time, so a
      // re-render or session refresh cannot spend extra AI requests.
      if (generatingRef.current || generatedDayRef.current === day) return;
      generatingRef.current = true;
      try {
        const used = await store.listUsedWords();
        const exclusions = [...list.map((w) => w.word), ...used];
        const generated = await generateDailyWord(key, exclusions, getLevels());
        generatedDayRef.current = day;
        try {
          await store.saveDailyWord(day, generated);
        } catch {
          // Si el guardado falla, la palabra igual queda visible hoy; se
          // reintentará guardar y no se generará otra durante este día.
        }
        setWord(generated);
        void publishWidgetWord(generated);
      } finally {
        generatingRef.current = false;
      }
    } catch (err) {
      setWord(null);
      setError(err instanceof GeminiError ? err.message : "No pudimos preparar tu palabra de hoy.");
    } finally {
      setLoading(false);
    }
  }, [store, day, yesterdayDay, session]);


  useEffect(() => {
    if (authLoading) return;
    void load();
  }, [authLoading, load]);

  useEffect(() => onLevelsChange(() => void load()), [load]);

  const canRestore = restores > 0;

  const recoverStreak = async () => {
    if (!consumeRestore()) {
      toast.error("Ya usaste tus 5 recuperaciones de este mes.");
      return;
    }
    try {
      await store.restoreStreak();
      const next = await store.touchStreak();
      setStreak(next.current_streak);
      setActiveToday(next.last_active === day);
      setLostStreak(false);
      setRestores(restoresLeft());
      toast.success("¡Racha recuperada!");
    } catch {
      toast.error("No pudimos recuperar la racha. Inténtalo otra vez.");
    }
  };

  /** Replaces today's word with a fresh one (used by "Ya la sabía"). */
  const regenerate = async (skip: string[]) => {
    if (generatingRef.current) return;
    const key = await store.getApiKey();
    if (!key) {
      setError("Añade tu clave de IA en Ajustes para generar otra palabra.");
      return;
    }
    const list = await store.listWords();
    const used = await store.listUsedWords();
    const exclusions = [...list.map((w) => w.word), ...used, ...skip];
    generatingRef.current = true;
    try {
      const generated = await generateDailyWord(key, exclusions, getLevels());
      generatedDayRef.current = day;
      try {
        await store.saveDailyWord(day, generated);
      } catch {
        // Mantener la palabra visible aunque el guardado falle; no regenerar.
      }
      setWord(generated);
      void publishWidgetWord(generated);
    } finally {
      generatingRef.current = false;
    }
  };

  const retryAnother = async () => {
    if (!word) return;
    setBusy(true);
    try {
      await regenerate([word.word]);
    } catch (err) {
      toast.error(
        err instanceof GeminiError ? err.message : "No pudimos buscar otra palabra. Inténtalo otra vez.",
      );
    } finally {
      setBusy(false);
    }
  };

  const act = async (status: "learned" | "known") => {
    if (!word) return;
    setBusy(true);
    try {
      await store.saveWord(word, status);

      if (status === "known") {
        // "Ya la sabía" no cuenta para la racha: la racha es por aprender.
        const list = await store.listWords();
        setWords(list);
        setLearnedCount(list.filter((w) => w.status === "learned").length);
        toast.success(`"${word.word}" va a "Ya las sabía". Buscando otra palabra…`);
        await regenerate([word.word]);
        return;
      }

      const next = await store.touchStreak();
      setStreak(next.current_streak);
      setActiveToday(true);
      const list = await store.listWords();
      setWords(list);
      setLearnedCount(list.filter((w) => w.status === "learned").length);
      setCelebrate(true);
      window.setTimeout(() => setCelebrate(false), 2200);
      toast.success(`¡"${word.word}" guardada en Mis palabras!`);
    } catch (err) {
      toast.error(
        err instanceof GeminiError ? err.message : "No pudimos guardar la palabra. Inténtalo otra vez.",
      );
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
        <StreakPill
          streak={streak}
          activeToday={activeToday}
          action={
            lostStreak ? (
              canRestore ? (
                <Button
                  size="sm"
                  variant="outline"
                  className="rounded-full"
                  onClick={() => void recoverStreak()}
                >
                  <Flame className="mr-1 h-3.5 w-3.5" />
                  Recuperar
                </Button>
              ) : (
                <span className="rounded-full border border-border bg-muted px-3 py-1.5 text-[11px] font-medium text-muted-foreground">
                  No es posible recuperar
                </span>
              )
            ) : undefined
          }
        />
      </header>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className="flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1.5 text-xs font-semibold text-primary">
          {rankProgress(learnedCount).rank.emoji} {rankProgress(learnedCount).rank.name}
        </span>
        {pending > 0 && (
          <span className="flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5 text-xs font-medium text-muted-foreground">
            <CloudOff className="h-3.5 w-3.5" />
            {pending} {pending === 1 ? "cambio" : "cambios"} por sincronizar
          </span>
        )}
      </div>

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
            onToggleFavorite={async () => {
              if (!existing) await store.saveWord(word, "learned");
              await store.toggleFavorite(word.word);
              const list = await store.listWords();
              setWords(list);
              setLearnedCount(list.filter((w) => w.status === "learned").length);
            }}
          />
          {existing && (
            <div className="mt-5 space-y-3">
              {existing.status === "learned" && (
                <p className="text-sm text-muted-foreground">
                  Esta es tu palabra de hoy. Tu siguiente palabra aparecerá mañana.
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {existing.status === "known" && (
                  <Button disabled={busy} className="rounded-xl" onClick={() => void retryAnother()}>
                    <RefreshCw className="mr-1 h-4 w-4" />
                    Buscar otra palabra
                  </Button>
                )}

                <Button asChild variant="secondary" className="rounded-xl">
                  <Link to="/mis-palabras">Ver mis palabras</Link>
                </Button>
                <Button asChild variant="ghost" className="rounded-xl">
                  <Link to="/repasar">Repasar ahora</Link>
                </Button>
              </div>
            </div>
          )}

        </div>
      ) : (
        <NeedsKeyNotice />
      )}

      {yesterdayWord && yesterdayExisting?.status === "learned" && (
        <section className="card-surface animate-rise mt-6 flex items-center justify-between gap-3 px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
              <BookOpen className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                📖 Palabra de ayer
              </p>
              <p className="truncate font-display text-base font-bold">
                {yesterdayWord.word}
                <span className="ml-2 text-xs font-medium text-muted-foreground">
                  {yesterdayWord.level}
                </span>
              </p>
            </div>
          </div>
          <Button
            variant="secondary"
            size="sm"
            className="shrink-0 rounded-xl"
            onClick={() => setReviewOpen(true)}
          >
            Repasar
          </Button>
        </section>
      )}

      <Dialog open={reviewOpen} onOpenChange={setReviewOpen}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto p-0">
          <DialogHeader className="sr-only">
            <DialogTitle>Repasar palabra de ayer</DialogTitle>
          </DialogHeader>
          {yesterdayWord && (
            <WordCard
              word={yesterdayWord}
              status={yesterdayExisting?.status ?? "learned"}
              favorite={yesterdayExisting?.favorite ?? false}
              onToggleFavorite={
                yesterdayExisting
                  ? async () => {
                      await store.toggleFavorite(yesterdayWord.word);
                      const list = await store.listWords();
                      setWords(list);
                    }
                  : undefined
              }
            />
          )}
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
