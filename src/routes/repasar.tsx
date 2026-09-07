import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BookOpen, Check, Lightbulb, PartyPopper, RotateCcw, Volume2, X } from "lucide-react";
import { AppShell } from "@/components/lexora/AppShell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { useLexora } from "@/hooks/useLexora";
import { buildPracticeTest } from "@/lib/lexora/practice";
import { speak } from "@/lib/lexora/tts";
import type { QuizQuestion, UserWord } from "@/lib/lexora/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/repasar")({
  head: () => ({
    meta: [
      { title: "Repasar — Lexora" },
      {
        name: "description",
        content:
          "Test de repaso de Lexora: practica el significado, el uso y los ejemplos de tus palabras guardadas.",
      },
      { property: "og:title", content: "Repasar — Lexora" },
      {
        property: "og:description",
        content: "Un test rápido con tus propias palabras, disponible cuando quieras y sin conexión.",
      },
    ],
  }),
  component: ReviewPage,
});

function ReviewPage() {
  const { store, loading: authLoading } = useLexora();
  const [words, setWords] = useState<UserWord[]>([]);
  const [questions, setQuestions] = useState<QuizQuestion[] | null>(null);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [loading, setLoading] = useState(true);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    void (async () => {
      setLoading(true);
      try {
        setWords(await store.listWords());
      } finally {
        setLoading(false);
      }
    })();
  }, [store, authLoading]);

  const start = () => {
    const test = buildPracticeTest(words);
    setQuestions(test);
    setIndex(0);
    setSelected(null);
    setScore(0);
    setFinished(false);
  };

  const current = questions?.[index];

  const choose = async (option: number) => {
    if (selected !== null || !current) return;
    setSelected(option);
    const correct = option === current.correct_index;
    if (correct) setScore((s) => s + 1);
    if (current.word) await store.reviewWord(current.word, correct);
  };

  const next = async () => {
    if (!questions) return;
    setSelected(null);
    if (index + 1 >= questions.length) {
      await store.touchStreak();
      setFinished(true);
    } else {
      setIndex((i) => i + 1);
    }
  };

  return (
    <AppShell>
      <header className="mb-5">
        <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Repasar</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Un test rápido con tus propias palabras: significados, uso y frases.
        </p>
      </header>

      {loading || authLoading ? (
        <Skeleton className="h-72 w-full rounded-2xl" />
      ) : finished && questions ? (
        <div className="card-surface animate-pop-in flex flex-col items-center gap-4 px-6 py-12 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-success/20 text-success">
            <PartyPopper className="h-7 w-7" />
          </span>
          <div>
            <h2 className="font-display text-xl font-bold">¡Repaso completado!</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Acertaste {score} de {questions.length} preguntas.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button className="rounded-xl" onClick={start}>
              <RotateCcw className="mr-1 h-4 w-4" />
              Repasar otra vez
            </Button>
            <Button asChild variant="secondary" className="rounded-xl">
              <Link to="/">Volver al inicio</Link>
            </Button>
          </div>
        </div>
      ) : !questions ? (
        <div className="card-surface animate-rise flex flex-col items-center gap-4 px-6 py-12 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-secondary text-primary">
            <BookOpen className="h-6 w-6" />
          </span>
          <div>
            <h2 className="font-display text-lg font-bold">
              {words.length < 4 ? "Aún faltan palabras" : "Test de repaso"}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {words.length < 4
                ? "Guarda al menos 4 palabras para poder repasarlas en forma de test."
                : "10 preguntas sobre tus palabras guardadas. Funciona sin conexión y sin gastar tu clave."}
            </p>
          </div>
          {words.length < 4 ? (
            <Button asChild className="rounded-xl">
              <Link to="/">Ver la palabra de hoy</Link>
            </Button>
          ) : (
            <Button size="lg" className="rounded-xl" onClick={start}>
              Repasar ahora
            </Button>
          )}
        </div>
      ) : !current ? (
        <div className="card-surface flex flex-col items-center gap-4 px-6 py-12 text-center">
          <p className="text-sm text-muted-foreground">
            No pudimos armar el test con tus palabras actuales.
          </p>
          <Button asChild className="rounded-xl">
            <Link to="/mis-palabras">Ver mis palabras</Link>
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <Progress value={((index + 1) / questions.length) * 100} className="h-2" />
            <span className="text-xs font-medium text-muted-foreground">
              {index + 1}/{questions.length}
            </span>
          </div>

          <div className="card-surface animate-pop-in px-5 py-6 sm:px-6">
            <div className="flex items-start justify-between gap-3">
              <p className="font-display text-lg font-bold leading-snug">{current.question}</p>
              {current.word ? (
                <button
                  onClick={() => speak(current.word)}
                  aria-label={`Escuchar ${current.word}`}
                  className="shrink-0 rounded-full p-2 text-primary transition-transform hover:scale-110"
                >
                  <Volume2 className="h-5 w-5" />
                </button>
              ) : null}
            </div>

            <div className="mt-5 space-y-2.5">
              {current.options.map((option, i) => {
                const isCorrect = i === current.correct_index;
                const isPicked = selected === i;
                return (
                  <button
                    key={option}
                    onClick={() => void choose(i)}
                    disabled={selected !== null}
                    className={cn(
                      "flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-all",
                      selected === null
                        ? "border-border hover:border-primary/50 hover:bg-secondary/60"
                        : isCorrect
                          ? "border-success bg-success/10"
                          : isPicked
                            ? "border-destructive bg-destructive/10"
                            : "border-border opacity-60",
                    )}
                  >
                    <span>{option}</span>
                    {selected !== null && isCorrect ? (
                      <Check className="h-4 w-4 shrink-0 text-success" />
                    ) : selected !== null && isPicked ? (
                      <X className="h-4 w-4 shrink-0 text-destructive" />
                    ) : null}
                  </button>
                );
              })}
            </div>

            {selected !== null ? (
              <div className="animate-rise mt-5 space-y-4">
                <div className="rounded-xl bg-secondary/70 p-4">
                  <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    <Lightbulb className="h-3.5 w-3.5" />
                    Explicación
                  </p>
                  <p className="mt-1.5 text-sm">{current.explanation}</p>
                </div>
                <Button size="lg" className="w-full rounded-xl" onClick={() => void next()}>
                  {index + 1 >= questions.length ? "Ver resultado" : "Siguiente"}
                </Button>
              </div>
            ) : (
              <p className="mt-4 text-center text-xs text-muted-foreground">
                Elige la opción correcta
              </p>
            )}
          </div>

          <div className="flex items-center justify-center">
            <Badge variant="secondary" className="rounded-full">
              Aciertos: {score}
            </Badge>
          </div>
        </div>
      )}
    </AppShell>
  );
}
