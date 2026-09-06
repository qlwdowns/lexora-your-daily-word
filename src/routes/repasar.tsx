import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Check, PartyPopper, RotateCcw, Volume2, X } from "lucide-react";
import { AppShell } from "@/components/lexora/AppShell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { useLexora } from "@/hooks/useLexora";
import { dueForReview } from "@/lib/lexora/store";
import { speak } from "@/lib/lexora/tts";
import type { UserWord } from "@/lib/lexora/types";

export const Route = createFileRoute("/repasar")({
  head: () => ({
    meta: [
      { title: "Repasar — Lexora" },
      {
        name: "description",
        content:
          "Repaso espaciado en Lexora: refuerza justo las palabras que estás a punto de olvidar.",
      },
      { property: "og:title", content: "Repasar — Lexora" },
      {
        property: "og:description",
        content: "Lexora elige automáticamente qué palabras necesitas repasar hoy.",
      },
    ],
  }),
  component: ReviewPage,
});

function ReviewPage() {
  const { store, loading: authLoading } = useLexora();
  const [queue, setQueue] = useState<UserWord[]>([]);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [done, setDone] = useState(false);
  const [correct, setCorrect] = useState(0);

  useEffect(() => {
    if (authLoading) return;
    void (async () => {
      setLoading(true);
      try {
        const words = await store.listWords();
        setQueue(dueForReview(words).slice(0, 10));
      } finally {
        setLoading(false);
      }
    })();
  }, [store, authLoading]);

  const current = queue[index];

  const answer = async (remembered: boolean) => {
    if (!current) return;
    await store.reviewWord(current.word, remembered);
    if (remembered) setCorrect((c) => c + 1);
    setRevealed(false);
    if (index + 1 >= queue.length) {
      await store.touchStreak();
      setDone(true);
    } else {
      setIndex((i) => i + 1);
    }
  };

  return (
    <AppShell>
      <header className="mb-5">
        <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Repasar</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Solo lo que toca hoy. Rápido y sin agobios.
        </p>
      </header>

      {loading || authLoading ? (
        <Skeleton className="h-72 w-full rounded-2xl" />
      ) : done ? (
        <div className="card-surface animate-pop-in flex flex-col items-center gap-4 px-6 py-12 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-success/20 text-success">
            <PartyPopper className="h-7 w-7" />
          </span>
          <div>
            <h2 className="font-display text-xl font-bold">¡Repaso completado!</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Recordaste {correct} de {queue.length} palabras.
            </p>
          </div>
          <Button asChild className="rounded-xl">
            <Link to="/">Volver al inicio</Link>
          </Button>
        </div>
      ) : !current ? (
        <div className="card-surface animate-rise flex flex-col items-center gap-4 px-6 py-12 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-secondary text-primary">
            <RotateCcw className="h-6 w-6" />
          </span>
          <div>
            <h2 className="font-display text-lg font-bold">Nada que repasar ahora</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Vuelve más tarde: iremos programando tus palabras poco a poco.
            </p>
          </div>
          <Button asChild className="rounded-xl">
            <Link to="/">Ver la palabra de hoy</Link>
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <Progress value={((index + 1) / queue.length) * 100} className="h-2" />
            <span className="text-xs font-medium text-muted-foreground">
              {index + 1}/{queue.length}
            </span>
          </div>

          <div className="card-surface animate-pop-in px-6 py-10 text-center">
            <Badge variant="secondary" className="rounded-full">
              {current.level}
            </Badge>
            <div className="mt-4 flex items-center justify-center gap-3">
              <h2 className="font-display text-4xl font-extrabold">{current.word}</h2>
              <button
                onClick={() => speak(current.word)}
                aria-label={`Escuchar ${current.word}`}
                className="rounded-full p-2 text-primary transition-transform hover:scale-110"
              >
                <Volume2 className="h-5 w-5" />
              </button>
            </div>

            {revealed ? (
              <div className="animate-rise mt-5 space-y-2">
                <p className="text-lg font-semibold text-primary">{current.data.meaning_es}</p>
                <p className="text-sm text-muted-foreground">{current.data.definition_en}</p>
                <p className="text-sm italic">“{current.data.example_en}”</p>
              </div>
            ) : (
              <p className="mt-6 text-sm text-muted-foreground">
                ¿Recuerdas qué significa?
              </p>
            )}

            <div className="mt-7">
              {revealed ? (
                <div className="flex flex-col gap-2.5 sm:flex-row">
                  <Button
                    size="lg"
                    onClick={() => void answer(true)}
                    className="flex-1 rounded-xl transition-transform active:scale-95"
                  >
                    <Check className="mr-1 h-4 w-4" />
                    La recordaba
                  </Button>
                  <Button
                    size="lg"
                    variant="secondary"
                    onClick={() => void answer(false)}
                    className="flex-1 rounded-xl transition-transform active:scale-95"
                  >
                    <X className="mr-1 h-4 w-4" />
                    No la recordaba
                  </Button>
                </div>
              ) : (
                <Button size="lg" className="w-full rounded-xl" onClick={() => setRevealed(true)}>
                  Mostrar respuesta
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
