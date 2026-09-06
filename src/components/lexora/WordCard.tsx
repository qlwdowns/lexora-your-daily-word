import { Check, Heart, Sparkles, Volume2 } from "lucide-react";
import type { WordData } from "@/lib/lexora/types";
import { speak } from "@/lib/lexora/tts";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

function DifficultyBar({ value }: { value: number }) {
  return (
    <div className="flex items-center gap-1.5">
      <div className="flex gap-1">
        {Array.from({ length: 10 }).map((_, i) => (
          <span
            key={i}
            className={cn(
              "h-1.5 w-3 rounded-full transition-colors",
              i < value ? "bg-accent" : "bg-muted",
            )}
          />
        ))}
      </div>
      <span className="text-xs font-medium text-muted-foreground">{value}/10</span>
    </div>
  );
}

interface WordCardProps {
  word: WordData;
  status?: "new" | "learned" | "known";
  favorite?: boolean;
  onLearn?: (() => void) | undefined;
  onKnown?: (() => void) | undefined;
  onToggleFavorite?: (() => void) | undefined;
  busy?: boolean | undefined;
}

export function WordCard({
  word,
  status = "new",
  favorite = false,
  onLearn,
  onKnown,
  onToggleFavorite,
  busy = false,
}: WordCardProps) {
  return (
    <article className="animate-rise card-surface overflow-hidden">
      <div className="bg-hero relative px-6 pt-7 pb-8 text-primary-foreground">
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="rounded-full border-0 bg-primary-foreground/20 text-primary-foreground backdrop-blur">
              {word.level}
            </Badge>
            <Badge className="rounded-full border-0 bg-primary-foreground/15 text-primary-foreground/90 backdrop-blur">
              {word.part_of_speech}
            </Badge>
            {status !== "new" && (
              <Badge className="rounded-full border-0 bg-primary-foreground/15 text-primary-foreground/90 backdrop-blur">
                {status === "learned" ? "Aprendida" : "Ya la sabía"}
              </Badge>
            )}
          </div>
          {onToggleFavorite && (
            <button
              onClick={onToggleFavorite}
              aria-label={favorite ? "Quitar de favoritas" : "Marcar como favorita"}
              className="rounded-full p-2 transition-transform hover:scale-110 active:scale-95"
            >
              <Heart className={cn("h-5 w-5", favorite && "fill-current")} />
            </button>
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-end gap-x-4 gap-y-2">
          <h1 className="font-display text-4xl font-extrabold sm:text-5xl">{word.word}</h1>
          <button
            onClick={() => speak(word.word)}
            aria-label={`Escuchar la pronunciación de ${word.word}`}
            className="mb-1 flex items-center gap-2 rounded-full bg-primary-foreground/20 px-3.5 py-2 text-sm font-medium backdrop-blur transition-all hover:bg-primary-foreground/30 active:scale-95"
          >
            <Volume2 className="h-4 w-4" />
            Escuchar
          </button>
        </div>
        <p className="mt-1.5 font-mono text-sm text-primary-foreground/85">{word.pronunciation}</p>
        <p className="mt-3 text-lg font-semibold text-primary-foreground/95">{word.meaning_es}</p>
      </div>

      <div className="space-y-5 px-6 py-6">
        <section>
          <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            Definición
          </h2>
          <p className="mt-1.5 text-[15px] text-foreground">{word.definition_en}</p>
        </section>

        <section className="rounded-xl border border-border bg-muted/50 p-4">
          <div className="flex items-start justify-between gap-3">
            <p className="text-[15px] font-medium text-foreground italic">“{word.example_en}”</p>
            <button
              onClick={() => speak(word.example_en)}
              aria-label="Escuchar el ejemplo"
              className="mt-0.5 rounded-full p-1.5 text-primary transition-transform hover:scale-110"
            >
              <Volume2 className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">{word.example_es}</p>
        </section>

        <div className="grid gap-4 sm:grid-cols-2">
          {word.synonyms.length > 0 && (
            <section>
              <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Sinónimos
              </h2>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {word.synonyms.map((s) => (
                  <Badge key={s} variant="secondary" className="rounded-full font-normal">
                    {s}
                  </Badge>
                ))}
              </div>
            </section>
          )}
          {word.common_collocations.length > 0 && (
            <section>
              <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Collocations
              </h2>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {word.common_collocations.map((c) => (
                  <Badge key={c} variant="outline" className="rounded-full font-normal">
                    {c}
                  </Badge>
                ))}
              </div>
            </section>
          )}
        </div>

        <section>
          <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            Dificultad
          </h2>
          <div className="mt-2">
            <DifficultyBar value={word.difficulty} />
          </div>
        </section>

        <section className="flex gap-3 rounded-xl border border-accent/40 bg-accent/10 p-4">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-accent-foreground" />
          <div>
            <h2 className="text-xs font-semibold tracking-wide text-accent-foreground uppercase">
              Por qué es útil
            </h2>
            <p className="mt-1 text-sm text-foreground">{word.why_useful}</p>
          </div>
        </section>

        {(onLearn || onKnown) && status === "new" && (
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <Button
              size="lg"
              disabled={busy}
              onClick={onLearn}
              className="flex-1 rounded-xl text-base transition-transform active:scale-[0.98]"
            >
              <Sparkles className="mr-1 h-4 w-4" />
              Aprender palabra
            </Button>
            <Button
              size="lg"
              variant="secondary"
              disabled={busy}
              onClick={onKnown}
              className="flex-1 rounded-xl text-base transition-transform active:scale-[0.98]"
            >
              <Check className="mr-1 h-4 w-4" />
              Ya la sé
            </Button>
          </div>
        )}
      </div>
    </article>
  );
}

export function WordCardSkeleton() {
  return (
    <div className="card-surface overflow-hidden">
      <div className="bg-muted px-6 pt-7 pb-8">
        <Skeleton className="h-6 w-24 rounded-full" />
        <Skeleton className="mt-5 h-12 w-56" />
        <Skeleton className="mt-3 h-4 w-32" />
        <Skeleton className="mt-3 h-6 w-44" />
      </div>
      <div className="space-y-4 px-6 py-6">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-20 w-full rounded-xl" />
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-12 w-full rounded-xl" />
      </div>
    </div>
  );
}
