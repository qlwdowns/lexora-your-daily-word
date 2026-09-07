import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { BookMarked, ChevronDown, Heart, Search, Trash2, Volume2 } from "lucide-react";
import { isDevMode, onDevModeChange } from "@/lib/lexora/dev";
import { AppShell } from "@/components/lexora/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useLexora } from "@/hooks/useLexora";
import { speak } from "@/lib/lexora/tts";
import type { UserWord } from "@/lib/lexora/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/mis-palabras")({
  head: () => ({
    meta: [
      { title: "Mis palabras — Lexora" },
      {
        name: "description",
        content:
          "Tu historial de vocabulario en Lexora: busca, filtra por nivel y marca favoritas.",
      },
      { property: "og:title", content: "Mis palabras — Lexora" },
      {
        property: "og:description",
        content: "Busca, filtra y repasa todas las palabras que has aprendido con Lexora.",
      },
    ],
  }),
  component: MyWordsPage,
});

const FILTERS = ["Todas", "A1", "A2", "B1", "B2", "C1", "Favoritas"] as const;
type Filter = (typeof FILTERS)[number];

function WordRow({
  item,
  onFavorite,
  onDelete,
}: {
  item: UserWord;
  onFavorite: () => void;
  onDelete?: (() => void) | undefined;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="card-surface animate-rise overflow-hidden">
      <div className="flex items-center gap-3 px-4 py-3.5">
        <button
          onClick={() => setOpen((v) => !v)}
          className="flex flex-1 items-center gap-3 text-left"
          aria-expanded={open}
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="font-display truncate text-lg font-bold">{item.word}</p>
              <Badge variant="secondary" className="rounded-full text-[10px]">
                {item.level}
              </Badge>
            </div>
            <p className="truncate text-sm text-muted-foreground">{item.data.meaning_es}</p>
          </div>
          <ChevronDown
            className={cn(
              "h-4 w-4 shrink-0 text-muted-foreground transition-transform",
              open && "rotate-180",
            )}
          />
        </button>
        <button
          onClick={() => speak(item.word)}
          aria-label={`Escuchar ${item.word}`}
          className="rounded-full p-2 text-primary transition-transform hover:scale-110"
        >
          <Volume2 className="h-4 w-4" />
        </button>
        <button
          onClick={onFavorite}
          aria-label={item.favorite ? "Quitar de favoritas" : "Marcar como favorita"}
          className={cn(
            "rounded-full p-2 transition-transform hover:scale-110",
            item.favorite ? "text-destructive" : "text-muted-foreground",
          )}
        >
          <Heart className={cn("h-4 w-4", item.favorite && "fill-current")} />
        </button>
        {onDelete && (
          <button
            onClick={onDelete}
            aria-label={`Borrar ${item.word}`}
            className="rounded-full p-2 text-destructive transition-transform hover:scale-110"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </div>
      {open && (
        <div className="animate-rise space-y-3 border-t border-border px-4 py-4 text-sm">
          <p className="text-muted-foreground">{item.data.definition_en}</p>
          <p className="font-medium italic">“{item.data.example_en}”</p>
          <p className="text-muted-foreground">{item.data.example_es}</p>
          <div className="flex flex-wrap gap-1.5">
            {item.data.synonyms.map((s) => (
              <Badge key={s} variant="outline" className="rounded-full font-normal">
                {s}
              </Badge>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">Dificultad {item.difficulty}/10</p>
        </div>
      )}
    </div>
  );
}

function MyWordsPage() {
  const { store, loading: authLoading } = useLexora();
  const [words, setWords] = useState<UserWord[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"learned" | "known">("learned");
  const [filter, setFilter] = useState<Filter>("Todas");
  const [sort, setSort] = useState<"recent" | "difficulty">("recent");
  const [query, setQuery] = useState("");
  const [dev, setDev] = useState(false);

  useEffect(() => {
    setDev(isDevMode());
    return onDevModeChange(() => setDev(isDevMode()));
  }, []);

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

  const visible = useMemo(() => {
    let list = words.filter((w) => w.status === tab);
    if (filter === "Favoritas") list = list.filter((w) => w.favorite);
    else if (filter !== "Todas") list = list.filter((w) => w.level === filter);
    const q = query.trim().toLowerCase();
    if (q) {
      list = list.filter((w) => w.word.includes(q) || w.data.meaning_es.toLowerCase().includes(q));
    }
    return [...list].sort((a, b) =>
      sort === "difficulty"
        ? b.difficulty - a.difficulty
        : b.created_at.localeCompare(a.created_at),
    );
  }, [words, tab, filter, query, sort]);

  const remove = async (word: string) => {
    if (!window.confirm(`¿Borrar "${word}" de tus palabras?`)) return;
    await store.deleteWord(word);
    setWords(await store.listWords());
  };

  const toggle = async (word: string) => {
    await store.toggleFavorite(word);
    setWords(await store.listWords());
  };

  return (
    <AppShell>
      <header className="mb-5">
        <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Mis palabras</h1>
        <p className="mt-1 text-sm text-muted-foreground">Todo tu vocabulario, siempre a mano.</p>
      </header>

      <div className="mb-4 flex gap-2 rounded-xl bg-muted p-1">
        {(
          [
            ["learned", "Aprendidas"],
            ["known", "Ya las sabía"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            onClick={() => setTab(value)}
            className={cn(
              "flex-1 rounded-lg px-3 py-2 text-sm font-medium transition-all",
              tab === value
                ? "bg-card text-foreground shadow-card"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="mb-3 space-y-3">
        <div className="relative">
          <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar palabra o traducción"
            className="rounded-xl pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-xs font-medium transition-all",
                filter === f
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground",
              )}
            >
              {f}
            </button>
          ))}
          <div className="ml-auto flex gap-1.5">
            {(
              [
                ["recent", "Recientes"],
                ["difficulty", "Dificultad"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                onClick={() => setSort(value)}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-xs font-medium transition-all",
                  sort === value
                    ? "border-accent bg-accent/20 text-accent-foreground"
                    : "border-border text-muted-foreground hover:text-foreground",
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading || authLoading ? (
        <div className="space-y-2.5">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-[74px] w-full rounded-2xl" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <div className="card-surface animate-rise flex flex-col items-center gap-4 px-6 py-12 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-secondary text-primary">
            <BookMarked className="h-6 w-6" />
          </span>
          <div>
            <h2 className="font-display text-lg font-bold">Todavía no hay palabras aquí</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Empieza con la palabra de hoy y aparecerá en esta lista.
            </p>
          </div>
          <Button asChild className="rounded-xl">
            <Link to="/">Ver la palabra de hoy</Link>
          </Button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {visible.map((item) => (
            <WordRow
              key={item.word}
              item={item}
              onFavorite={() => void toggle(item.word)}
              onDelete={dev ? () => void remove(item.word) : undefined}
            />
          ))}
        </div>
      )}
    </AppShell>
  );
}
