import { useState } from "react";
import { toast } from "sonner";
import { Check, Heart, Languages, Quote, Sparkles, Star, Tag, Volume2 } from "lucide-react";
import type { WordData } from "@/lib/lexora/types";
import { speak } from "@/lib/lexora/tts";
import { translateDefinition } from "@/lib/lexora/gemini";
import { useLexora } from "@/hooks/useLexora";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

function DifficultyDots({ value }: { value: number }) {
  const filled = Math.max(1, Math.round(value / 2));
  return (
    <div className="flex items-center gap-1.5" aria-label={`Dificultad ${value} de 10`}>
      <span className="text-hero-foreground/70 text-[11px] font-medium tracking-wide uppercase">
        Dificultad
      </span>
      <div className="flex gap-1">
        {Array.from({ length: 5 }).map((_, i) => (
          <span
            key={i}
            className={cn(
              "h-2 w-2 rounded-full",
              i < filled ? "bg-accent" : "bg-hero-foreground/25",
            )}
          />
        ))}
      </div>
    </div>
  );
}

function AccentButton({
  label,
  flag,
  onClick,
}: {
  label: string;
  flag: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      aria-label={`Escuchar pronunciación ${label}`}
      className="bg-hero-foreground/15 text-hero-foreground hover:bg-hero-foreground/25 flex items-center gap-2 rounded-full px-3.5 py-2 text-sm font-medium backdrop-blur transition-all active:scale-95"
    >
      <Volume2 className="h-4 w-4" />
      <span aria-hidden>{flag}</span>
      {label}
    </button>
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
  const { store } = useLexora();
  const [translated, setTranslated] = useState(false);
  const [liveTranslation, setLiveTranslation] = useState<string | null>(null);
  const [translating, setTranslating] = useState(false);

  const definitionEs = word.definition_es || liveTranslation;

  const toggleTranslated = async () => {
    if (translated) {
      setTranslated(false);
      return;
    }
    setTranslated(true);
    if (!definitionEs && !translating) {
      setTranslating(true);
      try {
        const key = await store.getApiKey();
        const es = await translateDefinition(key, word.definition_en);
        setLiveTranslation(es);
      } catch {
        // No escondas el fallo detrás del significado corto: avisa y vuelve al inglés.
        toast.error("No se pudo traducir la definición. Revisa tu API key en Ajustes.");
        setTranslated(false);
      } finally {
        setTranslating(false);
      }
    }
  };
  return (
    <article className="animate-rise card-surface overflow-hidden">
      <div className="bg-hero text-hero-foreground relative px-6 pt-6 pb-7">
        <div className="flex items-start justify-between gap-3">
          <span className="bg-hero-foreground/15 text-hero-foreground/90 rounded-full px-3 py-1 text-[11px] font-semibold tracking-[0.14em] uppercase backdrop-blur">
            Today’s word
          </span>
          <div className="flex items-center gap-2">
            <span className="text-hero-foreground/70 text-[11px] tracking-wide uppercase">
              {word.part_of_speech}
            </span>
            <Badge className="rounded-full border-0 bg-accent text-accent-foreground">
              {word.level}
            </Badge>
            {onToggleFavorite && (
              <button
                onClick={onToggleFavorite}
                aria-label={favorite ? "Quitar de favoritas" : "Marcar como favorita"}
                className="text-hero-foreground rounded-full p-1.5 transition-transform hover:scale-110 active:scale-95"
              >
                <Heart className={cn("h-5 w-5", favorite && "fill-current")} />
              </button>
            )}
          </div>
        </div>

        <h1 className="font-display mt-4 text-4xl leading-tight font-extrabold tracking-tight uppercase sm:text-5xl">
          {word.word}
        </h1>
        <p className="text-hero-foreground/75 mt-1 font-mono text-sm">{word.pronunciation}</p>
        <p className="text-hero-foreground mt-3 text-lg font-semibold italic">
          “{word.meaning_es}”
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          <AccentButton label="US" flag="🇺🇸" onClick={() => speak(word.word, "us")} />
          <AccentButton label="UK" flag="🇬🇧" onClick={() => speak(word.word, "uk")} />
          <div className="ml-auto">
            <DifficultyDots value={word.difficulty} />
          </div>
        </div>

        {status !== "new" && (
          <p className="text-hero-foreground/80 mt-4 text-xs font-medium tracking-wide uppercase">
            {status === "learned" ? "Aprendida" : "Ya la sabía"}
          </p>
        )}
      </div>

      <div className="space-y-4 px-5 py-5 sm:px-6">
        <section className="info-block">
          <div className="flex items-start justify-between gap-3">
            <h2 className="block-label">Definición</h2>
            <button
              onClick={() => void toggleTranslated()}
              aria-pressed={translated}
              className="flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold tracking-wide text-primary uppercase transition-colors hover:bg-primary/10"
            >
              <Languages className="h-3.5 w-3.5" />
              {translated ? "English" : "Traducir"}
            </button>
          </div>
          <p className="mt-2 text-[15px] text-foreground">
            {translated
              ? translating && !definitionEs
                ? "Traduciendo…"
                : definitionEs || word.meaning_es
              : word.definition_en}
          </p>
        </section>

        <section className="info-block">
          <div className="flex items-start justify-between gap-3">
            <h2 className="block-label">
              <Quote className="h-3.5 w-3.5" />
              Ejemplo
            </h2>
            <button
              onClick={() => speak(word.example_en)}
              aria-label="Escuchar el ejemplo"
              className="rounded-full p-1 text-primary transition-transform hover:scale-110"
            >
              <Volume2 className="h-4 w-4" />
            </button>
          </div>
          <p className="font-display mt-2 text-[17px] leading-snug font-semibold text-foreground">
            {word.example_en}
          </p>
          <p className="mt-2 text-sm text-muted-foreground">{word.example_es}</p>
        </section>

        {word.synonyms.length > 0 && (
          <section className="info-block">
            <h2 className="block-label">
              <Tag className="h-3.5 w-3.5" />
              Sinónimos
            </h2>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {word.synonyms.map((s) => (
                <Badge key={s} variant="secondary" className="rounded-full font-normal">
                  {s}
                </Badge>
              ))}
            </div>
          </section>
        )}

        {word.common_collocations.length > 0 && (
          <section className="info-block">
            <h2 className="block-label">Collocations</h2>
            <ul className="mt-2.5 space-y-1.5">
              {word.common_collocations.map((c) => (
                <li key={c} className="flex items-start gap-2 text-[15px] text-foreground">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                  {c}
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="info-block">
          <h2 className="block-label">
            <Sparkles className="h-3.5 w-3.5" />
            Por qué es útil
          </h2>
          <p className="mt-2 text-[15px] text-foreground">{word.why_useful}</p>
        </section>

        {(onLearn || onKnown) && status === "new" && (
          <div className="space-y-2.5 pt-1">
            <Button
              size="lg"
              variant="outline"
              disabled={busy}
              onClick={onKnown}
              className="w-full rounded-xl text-base transition-transform active:scale-[0.98]"
            >
              <Check className="mr-1.5 h-4 w-4" />
              Ya la sabía
            </Button>
            <Button
              size="lg"
              disabled={busy}
              onClick={onLearn}
              className="bg-accent-gradient text-accent-foreground w-full rounded-xl border-0 text-base font-semibold shadow-glow transition-transform hover:opacity-95 active:scale-[0.98]"
            >
              <Star className="mr-1.5 h-4 w-4" />
              Aprender palabra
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
        <Skeleton className="h-6 w-28 rounded-full" />
        <Skeleton className="mt-5 h-12 w-56" />
        <Skeleton className="mt-3 h-4 w-32" />
        <Skeleton className="mt-3 h-6 w-44" />
      </div>
      <div className="space-y-4 px-6 py-6">
        <Skeleton className="h-16 w-full rounded-xl" />
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-16 w-full rounded-xl" />
        <Skeleton className="h-12 w-full rounded-xl" />
      </div>
    </div>
  );
}
