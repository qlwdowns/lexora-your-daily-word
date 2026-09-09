import type { LexoraStore } from "./store";
import { mirrorKey, patchLocal, readLocal } from "./local";
import type { TestResult, WordData, WordStatus } from "./types";

/**
 * Offline support: cloud reads are mirrored on the device so words, favourites
 * and progress stay readable without internet. Writes that cannot reach the
 * cloud are queued and replayed automatically when the connection returns.
 */

type QueuedOp =
  | { op: "saveWord"; word: WordData; status: WordStatus }
  | { op: "toggleFavorite"; word: string }
  | { op: "reviewWord"; word: string; remembered: boolean }
  | { op: "saveDailyWord"; day: string; word: WordData }
  | { op: "saveTest"; result: Omit<TestResult, "id" | "created_at"> }
  | { op: "touchStreak" }
  | { op: "restoreStreak" }
  | { op: "clearWords" }
  | { op: "deleteWord"; word: string }
  | { op: "setApiKey"; key: string };

const queueListeners = new Set<() => void>();

function queueKey(userId: string): string {
  return `lexora.queue.${userId}`;
}

function readQueue(userId: string): QueuedOp[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(queueKey(userId));
    return raw ? (JSON.parse(raw) as QueuedOp[]) : [];
  } catch {
    return [];
  }
}

function writeQueue(userId: string, ops: QueuedOp[]): void {
  try {
    window.localStorage.setItem(queueKey(userId), JSON.stringify(ops));
  } catch {
    /* ignore */
  }
  queueListeners.forEach((fn) => fn());
}

export function pendingCount(userId: string | null): number {
  return userId ? readQueue(userId).length : 0;
}

export function onPendingChange(fn: () => void): () => void {
  queueListeners.add(fn);
  return () => queueListeners.delete(fn);
}

export function isOnline(): boolean {
  if (typeof navigator === "undefined") return true;
  return navigator.onLine !== false;
}

async function apply(cloud: LexoraStore, item: QueuedOp): Promise<void> {
  switch (item.op) {
    case "saveWord":
      return cloud.saveWord(item.word, item.status);
    case "toggleFavorite":
      return cloud.toggleFavorite(item.word);
    case "reviewWord":
      return cloud.reviewWord(item.word, item.remembered);
    case "saveDailyWord":
      return cloud.saveDailyWord(item.day, item.word);
    case "saveTest":
      return cloud.saveTest(item.result);
    case "touchStreak":
      await cloud.touchStreak();
      return;
    case "restoreStreak":
      await cloud.restoreStreak();
      return;
    case "clearWords":
      return cloud.clearWords();
    case "deleteWord":
      return cloud.deleteWord(item.word);
    case "setApiKey":
      return cloud.setApiKey(item.key);
  }
}

let flushing = false;

/** Replays queued changes; stops at the first failure to keep the order. */
export async function flushQueue(cloud: LexoraStore, userId: string): Promise<number> {
  if (flushing || !isOnline()) return 0;
  flushing = true;
  try {
    let ops = readQueue(userId);
    let done = 0;
    while (ops.length > 0) {
      const [head, ...rest] = ops as [QueuedOp, ...QueuedOp[]];
      try {
        await apply(cloud, head);
      } catch {
        break;
      }
      ops = rest;
      writeQueue(userId, ops);
      done += 1;
    }
    return done;
  } finally {
    flushing = false;
  }
}

export function withOffline(cloud: LexoraStore, mirror: LexoraStore, userId: string): LexoraStore {
  const key = mirrorKey(userId);
  const enqueue = (item: QueuedOp) => writeQueue(userId, [...readQueue(userId), item]);

  const flushSoon = () => {
    void flushQueue(cloud, userId);
  };
  if (typeof window !== "undefined") {
    window.addEventListener("online", flushSoon);
    flushSoon();
  }

  /** Runs a cloud read, mirroring the result; falls back to the device copy. */
  async function read<T>(
    run: () => Promise<T>,
    save: (value: T) => void,
    fallback: () => T | Promise<T>,
  ): Promise<T> {
    if (!isOnline()) return fallback();
    try {
      const value = await run();
      save(value);
      return value;
    } catch {
      return fallback();
    }
  }

  /** Applies a write locally first, then to the cloud (queued when offline). */
  async function write(local: () => Promise<void>, item: QueuedOp): Promise<void> {
    await local();
    if (!isOnline() || readQueue(userId).length > 0) {
      enqueue(item);
      flushSoon();
      return;
    }
    try {
      await apply(cloud, item);
    } catch (err) {
      if (!isOnline()) {
        enqueue(item);
        return;
      }
      throw err;
    }
  }

  return {
    isGuest: false,
    getApiKey: () =>
      read(
        () => cloud.getApiKey(),
        (value) => {
          if (value) void mirror.setApiKey(value);
        },
        () => mirror.getApiKey(),
      ),
    setApiKey: async (k) => {
      await write(() => mirror.setApiKey(k), { op: "setApiKey", key: k });
    },
    clearApiKey: async () => {
      await mirror.clearApiKey();
      await cloud.clearApiKey();
    },
    getDailyWord: async (day) => {
      if (!isOnline()) return mirror.getDailyWord(day);
      try {
        const value = await cloud.getDailyWord(day);
        if (value) {
          void mirror.saveDailyWord(day, value);
          return value;
        }
        // La nube no tiene la palabra del día (p. ej. el guardado quedó en
        // cola): confía en la copia del dispositivo en vez de regenerar.
        return await mirror.getDailyWord(day);
      } catch {
        return mirror.getDailyWord(day);
      }
    },
    saveDailyWord: (day, word) =>
      write(() => mirror.saveDailyWord(day, word), { op: "saveDailyWord", day, word }),
    listUsedWords: async () => {
      const local = await mirror.listUsedWords();
      if (!isOnline()) return local;
      try {
        const cloudUsed = await cloud.listUsedWords();
        return Array.from(new Set([...cloudUsed, ...local]));
      } catch {
        return local;
      }
    },
    listWords: () =>
      read(
        () => cloud.listWords(),
        (words) => patchLocal(key, { words }),
        () => readLocal(key).words,
      ),
    clearWords: () => write(() => mirror.clearWords(), { op: "clearWords" }),
    deleteWord: (word) => write(() => mirror.deleteWord(word), { op: "deleteWord", word }),
    saveWord: (data, status) =>
      write(() => mirror.saveWord(data, status), { op: "saveWord", word: data, status }),
    toggleFavorite: (word) =>
      write(() => mirror.toggleFavorite(word), { op: "toggleFavorite", word }),
    reviewWord: (word, remembered) =>
      write(() => mirror.reviewWord(word, remembered), { op: "reviewWord", word, remembered }),
    listTests: () =>
      read(
        () => cloud.listTests(),
        (tests) => patchLocal(key, { tests }),
        () => readLocal(key).tests,
      ),
    saveTest: (result) => write(() => mirror.saveTest(result), { op: "saveTest", result }),
    getStreak: () =>
      read(
        () => cloud.getStreak(),
        (streak) => patchLocal(key, { streak }),
        () => readLocal(key).streak,
      ),
    touchStreak: async () => {
      const next = await mirror.touchStreak();
      await write(async () => {}, { op: "touchStreak" });
      return next;
    },
    restoreStreak: async () => {
      const next = await mirror.restoreStreak();
      await write(async () => {}, { op: "restoreStreak" });
      return next;
    },
  };
}
