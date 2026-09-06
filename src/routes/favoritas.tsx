import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Heart, Search, Volume2 } from "lucide-react";
import { AppShell } from "@/components/lexora/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useLexora } from "@/hooks/useLexora";
import { speak } from "@/lib/lexora/tts";
import type { UserWord } from "@/lib/lexora/types";

export const Route = createFileRoute("/favoritas")({
  head: () => ({
    meta: [
      { title: "Favoritas — Lex★ra" },
      {
        name: "description",
        content:
          "Todas tus palabras favoritas de inglés en un solo lugar, con audio, ejemplos y significado.",
      },
      { property: "og:title", content: "Favoritas — Lex★ra" },
      {
        property: "og:description",
        content: "Tus palabras favoritas de inglés, listas para repasar cuando quieras.",
      },
    ],
  }),
  component: FavoritesPage,
});

function FavoritesPage() {
  const { store, loading: authLoading } = useLexora();
  const [words, setWords] = useState<UserWord[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");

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

  const favorites = useMemo(() => {
    const q = query.trim().toLowerCase();
    return words
      .filter((w) => w.favorite)
      .filter((w) => !q || w.word.includes(q) || w.data.meaning_es.toLowerCase().includes(q))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }, [words, query]);

  const unfavorite = async (word: string) => {
    await store.toggleFavorite(word);
    setWords(await store.listWords());
  };

  return (
    <AppShell>
      <header className="mb-5 flex items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Favoritas</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Las palabras que quieres tener siempre cerca.
          </p>
        </div>
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
          <Heart className="h-5 w-5 fill-current" />
        </span>
      </header>

      <div className="relative mb-4">
        <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar entre tus favoritas"
          className="rounded-xl pl-9"
        />
      </div>

      {loading || authLoading ? (
        <div className="space-y-2.5">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-[92px] w-full rounded-2xl" />
          ))}
        </div>
      ) : favorites.length === 0 ? (
        <div className="card-surface animate-rise flex flex-col items-center gap-4 px-6 py-12 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
            <Heart className="h-6 w-6" />
          </span>
          <div>
            <h2 className="font-display text-lg font-bold">Aún no tienes favoritas</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Toca el corazón en cualquier palabra y aparecerá aquí.
            </p>
          </div>
          <Button asChild className="rounded-xl">
            <Link to="/mis-palabras">Ir a mis palabras</Link>
          </Button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {favorites.map((item) => (
            <article key={item.word} className="card-surface animate-rise px-4 py-4">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display truncate text-lg font-bold">{item.word}</h2>
                    <Badge variant="secondary" className="rounded-full text-[10px]">
                      {item.level}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-sm text-muted-foreground">{item.data.meaning_es}</p>
                  <p className="mt-2 text-sm font-medium italic">“{item.data.example_en}”</p>
                </div>
                <div className="flex shrink-0 flex-col gap-1">
                  <button
                    onClick={() => speak(item.word)}
                    aria-label={`Escuchar ${item.word}`}
                    className="rounded-full p-2 text-primary transition-transform hover:scale-110"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => void unfavorite(item.word)}
                    aria-label="Quitar de favoritas"
                    className="rounded-full p-2 text-destructive transition-transform hover:scale-110"
                  >
                    <Heart className="h-4 w-4 fill-current" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </AppShell>
  );
}
