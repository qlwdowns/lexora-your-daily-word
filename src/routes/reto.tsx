import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CalendarClock, Check, Lightbulb, PartyPopper, Sparkles, Trophy, X } from "lucide-react";
import { AppShell } from "@/components/lexora/AppShell";
import { NeedsKeyNotice } from "@/components/lexora/NeedsKeyNotice";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useLexora } from "@/hooks/useLexora";
import { GeminiError, generateQuiz } from "@/lib/lexora/gemini";
import { isWeekend, type QuizQuestion, type UserWord } from "@/lib/lexora/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/reto")({
  head: () => ({
    meta: [
      { title: "Weekend Challenge — Lexora" },
      {
        name: "description",
        content: "El reto de fin de semana de Lexora: 10 preguntas con tus propias palabras.",
      },
      { property: "og:title", content: "Weekend Challenge — Lexora" },
      {
        property: "og:description",
        content: "Pon a prueba tu vocabulario cada sábado y domingo con 10 preguntas.",
      },
    ],
  }),
  component: ChallengePage,
});

function ChallengePage() {
  const { store, loading: authLoading } = useLexora();
  const [words, setWords] = useState<UserWord[]>([]);
  const [hasKey, setHasKey] = useState(false);
  const [ready, setReady] = useState(false);
  const [questions, setQuestions] = useState<QuizQuestion[] | null>(null);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [weak, setWeak] = useState<string[]>([]);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);
  const [answers, setAnswers] = useState<{ question: QuizQuestion; picked: number }[]>([]);

  useEffect(() => {
    if (authLoading) return;
    void (async () => {
      const [key, list] = await Promise.all([store.getApiKey(), store.listWords()]);
      setHasKey(Boolean(key));
      setWords(list);
      setReady(true);
    })();
  }, [store, authLoading]);

  const start = async () => {
    setGenerating(true);
    setError(null);
    try {
      const key = await store.getApiKey();
      const quiz = await generateQuiz(
        key,
        words.map((w) => ({ word: w.word, meaning_es: w.data.meaning_es, level: w.level })),
      );
      setQuestions(quiz);
      setIndex(0);
      setScore(0);
      setWeak([]);
      setSelected(null);
      setAnswers([]);
      setFinished(false);
    } catch (err) {
      setError(err instanceof GeminiError ? err.message : "No pudimos crear el reto.");
    } finally {
      setGenerating(false);
    }
  };

  const choose = (i: number) => {
    if (selected !== null || !questions) return;
    setSelected(i);
    const q = questions[index]!;
    setAnswers((a) => [...a, { question: q, picked: i }]);
    if (i === q.correct_index) setScore((s) => s + 1);
    else if (q.word) setWeak((w) => (w.includes(q.word) ? w : [...w, q.word]));
  };

  const next = async () => {
    if (!questions) return;
    if (index + 1 >= questions.length) {
      const finalScore = score;
      try {
        await store.saveTest({ score: finalScore, total: questions.length, weak_words: weak });
        await store.touchStreak();
      } catch {
        /* keep the result on screen even if saving fails */
      }
      setFinished(true);
    } else {
      setIndex((i) => i + 1);
      setSelected(null);
    }
  };

  if (!ready || authLoading) {
    return (
      <AppShell>
        <Skeleton className="mb-5 h-9 w-56" />
        <Skeleton className="h-72 w-full rounded-2xl" />
      </AppShell>
    );
  }

  const q = questions?.[index];

  return (
    <AppShell>
      <header className="mb-5">
        <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Weekend Challenge</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          10 preguntas con las palabras que ya has visto.
        </p>
      </header>

      {!isWeekend() ? (
        <div className="card-surface animate-rise flex flex-col items-center gap-4 px-6 py-12 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/20 text-accent-foreground">
            <CalendarClock className="h-6 w-6" />
          </span>
          <div>
            <h2 className="font-display text-lg font-bold">Disponible sábado y domingo</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Mientras tanto, sigue aprendiendo tu palabra diaria.
            </p>
          </div>
          <Button asChild className="rounded-xl">
            <Link to="/">Ver la palabra de hoy</Link>
          </Button>
        </div>
      ) : !hasKey ? (
        <NeedsKeyNotice description="El reto se crea con tu propia clave de Gemini. Añádela en Ajustes para jugar." />
      ) : words.length < 4 ? (
        <div className="card-surface animate-rise flex flex-col items-center gap-4 px-6 py-12 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-secondary text-primary">
            <Sparkles className="h-6 w-6" />
          </span>
          <div>
            <h2 className="font-display text-lg font-bold">Necesitas algunas palabras más</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Guarda al menos 4 palabras y el reto estará listo.
            </p>
          </div>
          <Button asChild className="rounded-xl">
            <Link to="/">Ver la palabra de hoy</Link>
          </Button>
        </div>
      ) : finished && questions ? (
        <div className="card-surface animate-pop-in flex flex-col items-center gap-4 px-6 py-12 text-center">
          <span className="bg-accent-gradient flex h-16 w-16 items-center justify-center rounded-2xl text-accent-foreground shadow-glow">
            <PartyPopper className="h-7 w-7" />
          </span>
          <div>
            <h2 className="font-display text-2xl font-extrabold">
              {score}/{questions.length}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {score >= questions.length * 0.8
                ? "¡Excelente trabajo!"
                : "Buen intento, ya casi lo tienes."}
            </p>
          </div>
          {weak.length > 0 && (
            <div className="w-full rounded-xl border border-border bg-muted/50 p-4 text-left">
              <p className="block-label">Palabras a reforzar</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {weak.map((w) => (
                  <Badge key={w} variant="outline" className="rounded-full">
                    {w}
                  </Badge>
                ))}
              </div>
            </div>
          )}
          {answers.length > 0 && (
            <div className="w-full space-y-2 text-left">
              <p className="block-label">Repaso de tus respuestas</p>
              {answers.map((a, i) => {
                const ok = a.picked === a.question.correct_index;
                return (
                  <div
                    key={i}
                    className={cn(
                      "rounded-xl border px-4 py-3",
                      ok
                        ? "border-success/40 bg-success/5"
                        : "border-destructive/40 bg-destructive/5",
                    )}
                  >
                    <p className="flex items-start gap-2 text-sm font-semibold">
                      {ok ? (
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                      ) : (
                        <X className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                      )}
                      {a.question.question}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Respuesta correcta:{" "}
                      <span className="font-medium text-foreground">
                        {a.question.options[a.question.correct_index]}
                      </span>
                    </p>
                    {a.question.explanation && (
                      <p className="mt-1 text-xs text-muted-foreground">{a.question.explanation}</p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          <div className="flex flex-wrap justify-center gap-2">
            <Button asChild className="rounded-xl">
              <Link to="/repasar">Repasar ahora</Link>
            </Button>
            <Button variant="secondary" className="rounded-xl" onClick={() => void start()}>
              Otro reto
            </Button>
          </div>
        </div>
      ) : questions && q ? (
        <div className="space-y-4">
          <div className="card-surface flex items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>
                  Pregunta {index + 1} de {questions.length}
                </span>
                <span className="flex items-center gap-1 text-foreground">
                  <Trophy className="h-3.5 w-3.5 text-accent" />
                  {score} correctas
                </span>
              </div>
              <Progress value={((index + 1) / questions.length) * 100} className="mt-2 h-2" />
            </div>
          </div>
          <div className="card-surface animate-pop-in px-5 py-6 sm:px-6">
            {q.word && (
              <Badge variant="secondary" className="mb-3 rounded-full text-[10px] uppercase">
                {q.word}
              </Badge>
            )}
            <h2 className="font-display text-lg leading-snug font-bold sm:text-xl">{q.question}</h2>
            <div className="mt-4 space-y-2.5">
              {q.options.map((option, i) => {
                const isCorrect = i === q.correct_index;
                const chosen = selected === i;
                return (
                  <button
                    key={i}
                    onClick={() => choose(i)}
                    disabled={selected !== null}
                    className={cn(
                      "flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-all",
                      selected === null
                        ? "border-border hover:border-primary/50 hover:bg-secondary/60"
                        : isCorrect
                          ? "border-success bg-success/15"
                          : chosen
                            ? "border-destructive bg-destructive/10"
                            : "border-border opacity-60",
                    )}
                  >
                    <span className="flex items-center gap-3">
                      <span
                        className={cn(
                          "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold",
                          selected === null
                            ? "bg-secondary text-primary"
                            : isCorrect
                              ? "bg-success text-success-foreground"
                              : chosen
                                ? "bg-destructive text-destructive-foreground"
                                : "bg-muted text-muted-foreground",
                        )}
                      >
                        {String.fromCharCode(65 + i)}
                      </span>
                      {option}
                    </span>
                    {selected !== null && isCorrect && <Check className="h-4 w-4 text-success" />}
                    {selected !== null && chosen && !isCorrect && (
                      <X className="h-4 w-4 text-destructive" />
                    )}
                  </button>
                );
              })}
            </div>
            {selected !== null && (
              <div
                className={cn(
                  "animate-rise mt-4 rounded-xl border p-4",
                  selected === q.correct_index
                    ? "border-success/40 bg-success/10"
                    : "border-accent/40 bg-accent/10",
                )}
              >
                <p className="flex items-center gap-2 text-sm font-bold">
                  {selected === q.correct_index ? (
                    <>
                      <Check className="h-4 w-4 text-success" />
                      ¡Correcto!
                    </>
                  ) : (
                    <>
                      <Lightbulb className="h-4 w-4 text-accent" />
                      Casi: la respuesta es “{q.options[q.correct_index]}”
                    </>
                  )}
                </p>
                <p className="mt-2 text-sm text-foreground">{q.explanation}</p>
                <Button className="mt-3 w-full rounded-xl" onClick={() => void next()}>
                  {index + 1 >= questions.length ? "Ver resultado" : "Siguiente"}
                </Button>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="card-surface animate-rise flex flex-col items-center gap-4 px-6 py-12 text-center">
          <span className="bg-accent-gradient flex h-14 w-14 items-center justify-center rounded-2xl text-accent-foreground">
            <Sparkles className="h-6 w-6" />
          </span>
          <div>
            <h2 className="font-display text-lg font-bold">¿Listo para el reto?</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              10 preguntas, 4 opciones y explicación en cada respuesta.
            </p>
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button
            size="lg"
            className="rounded-xl"
            disabled={generating}
            onClick={() => void start()}
          >
            {generating ? "Preparando preguntas…" : "Empezar el reto"}
          </Button>
        </div>
      )}
    </AppShell>
  );
}
