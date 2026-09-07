import type { LexoraStore } from "./store";

/**
 * In-memory read cache so moving between screens is instant: reads are served
 * from memory (and deduped while in flight), writes invalidate the scope.
 */
const cache = new Map<string, Promise<unknown>>();

function scopeKey(scope: string, name: string, arg?: string): string {
  return arg === undefined ? `${scope}|${name}` : `${scope}|${name}|${arg}`;
}

function invalidate(scope: string): void {
  for (const key of Array.from(cache.keys())) {
    if (key.startsWith(`${scope}|`)) cache.delete(key);
  }
}

function cached<T>(key: string, run: () => Promise<T>): Promise<T> {
  const hit = cache.get(key) as Promise<T> | undefined;
  if (hit) return hit;
  const promise = run().catch((err) => {
    cache.delete(key);
    throw err;
  });
  cache.set(key, promise);
  return promise;
}

export function withCache(store: LexoraStore, scope: string): LexoraStore {
  const wrapped: LexoraStore = {
    isGuest: store.isGuest,
    getApiKey: () => cached(scopeKey(scope, "apiKey"), () => store.getApiKey()),
    setApiKey: async (key) => {
      await store.setApiKey(key);
      invalidate(scope);
    },
    clearApiKey: async () => {
      await store.clearApiKey();
      invalidate(scope);
    },
    getDailyWord: (day) => cached(scopeKey(scope, "daily", day), () => store.getDailyWord(day)),
    saveDailyWord: async (day, word) => {
      await store.saveDailyWord(day, word);
      invalidate(scope);
      cache.set(scopeKey(scope, "daily", day), Promise.resolve(word));
    },
    listUsedWords: () => cached(scopeKey(scope, "used"), () => store.listUsedWords()),
    listWords: () => cached(scopeKey(scope, "words"), () => store.listWords()),
    clearWords: async () => {
      await store.clearWords();
      invalidate(scope);
    },
    deleteWord: async (word) => {
      await store.deleteWord(word);
      invalidate(scope);
    },
    saveWord: async (data, status) => {
      await store.saveWord(data, status);
      invalidate(scope);
    },
    toggleFavorite: async (word) => {
      await store.toggleFavorite(word);
      invalidate(scope);
    },
    reviewWord: async (word, remembered) => {
      await store.reviewWord(word, remembered);
      invalidate(scope);
    },
    listTests: () => cached(scopeKey(scope, "tests"), () => store.listTests()),
    saveTest: async (result) => {
      await store.saveTest(result);
      invalidate(scope);
    },
    getStreak: () => cached(scopeKey(scope, "streak"), () => store.getStreak()),
    touchStreak: async () => {
      const next = await store.touchStreak();
      invalidate(scope);
      cache.set(scopeKey(scope, "streak"), Promise.resolve(next));
      return next;
    },
    restoreStreak: async () => {
      const next = await store.restoreStreak();
      invalidate(scope);
      cache.set(scopeKey(scope, "streak"), Promise.resolve(next));
      return next;
    },
  };
  return wrapped;
}

export function clearLexoraCache(): void {
  cache.clear();
}
