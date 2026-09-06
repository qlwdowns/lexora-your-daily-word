import type { Json } from "@/integrations/supabase/types";
import type { StreakState, TestResult, UserWord, WordData, WordStatus } from "./types";
import { todayKey } from "./types";
import { clearLexoraCache, withCache } from "./cache";
import { requireBackendClient } from "./byoBackend";
import { withOffline } from "./offline";

/** The shared Lexora cloud. */
function db() {
  return requireBackendClient();
}

const GUEST_KEY = "lexora.guest.v1";
const GUEST_API_KEY = "lexora.gemini.key";

export interface LocalState {
  daily: Record<string, WordData>;
  words: UserWord[];
  tests: TestResult[];
  streak: StreakState;
  apiKey?: string;
}

function emptyLocal(): LocalState {
  return {
    daily: {},
    words: [],
    tests: [],
    streak: { current_streak: 0, best_streak: 0, last_active: null },
  };
}

function readLocal(key: string): LocalState {
  if (typeof window === "undefined") return emptyLocal();
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return emptyLocal();
    return { ...emptyLocal(), ...(JSON.parse(raw) as Partial<LocalState>) } as LocalState;
  } catch {
    return emptyLocal();
  }
}

function writeLocal(key: string, state: LocalState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(state));
  } catch {
    /* storage full or unavailable */
  }
}

/** Plain-JSON view of a word, accepted by the database client. */
function toJson(word: WordData): Json {
  return { ...word } as unknown as Json;
}

/** Spaced repetition intervals in days per stage. */
const INTERVALS = [1, 2, 4, 8, 16, 32];

export function nextReviewAt(stage: number): string {
  const days = INTERVALS[Math.min(stage, INTERVALS.length - 1)] ?? 32;
  return new Date(Date.now() + days * 86400000).toISOString();
}

type Row = {
  word: string;
  status: string;
  level: string | null;
  difficulty: number | null;
  favorite: boolean;
  data: unknown;
  review_stage: number;
  review_at: string | null;
  created_at: string;
};

function rowToWord(row: Row): UserWord {
  const data = row.data as WordData;
  return {
    word: row.word,
    status: (row.status as WordStatus) ?? "learned",
    level: (row.level as UserWord["level"]) ?? data?.level ?? "B2",
    difficulty: row.difficulty ?? data?.difficulty ?? 5,
    favorite: row.favorite,
    data,
    review_stage: row.review_stage ?? 0,
    review_at: row.review_at,
    created_at: row.created_at,
  };
}

export interface LexoraStore {
  isGuest: boolean;
  getApiKey(): Promise<string>;
  setApiKey(key: string): Promise<void>;
  clearApiKey(): Promise<void>;
  getDailyWord(day: string): Promise<WordData | null>;
  saveDailyWord(day: string, word: WordData): Promise<void>;
  /** Every word ever served as a daily word (used to avoid repeats). */
  listUsedWords(): Promise<string[]>;
  listWords(): Promise<UserWord[]>;
  saveWord(data: WordData, status: WordStatus): Promise<void>;
  toggleFavorite(word: string): Promise<void>;
  reviewWord(word: string, remembered: boolean): Promise<void>;
  listTests(): Promise<TestResult[]>;
  saveTest(result: Omit<TestResult, "id" | "created_at">): Promise<void>;
  getStreak(): Promise<StreakState>;
  touchStreak(): Promise<StreakState>;
  /** Uses one monthly recovery: keeps the streak alive as if yesterday counted. */
  restoreStreak(): Promise<StreakState>;
}

export function localStore(storageKey: string, apiKeyStorage = GUEST_API_KEY): LexoraStore {
  const read = () => readLocal(storageKey);
  const write = (s: LocalState) => writeLocal(storageKey, s);
  return {
    isGuest: true,
    async getApiKey() {
      if (typeof window === "undefined") return "";
      return window.localStorage.getItem(apiKeyStorage) ?? "";
    },
    async setApiKey(key) {
      window.localStorage.setItem(apiKeyStorage, key);
    },
    async clearApiKey() {
      window.localStorage.removeItem(apiKeyStorage);
    },
    async getDailyWord(day) {
      return read().daily[day] ?? null;
    },
    async saveDailyWord(day, word) {
      const state = read();
      state.daily[day] = word;
      write(state);
    },
    async listUsedWords() {
      const state = read();
      return [
        ...Object.values(state.daily).map((w) => w.word),
        ...state.words.map((w) => w.word),
      ];
    },
    async listWords() {
      return read().words;
    },
    async saveWord(data, status) {
      const state = read();
      if (state.words.some((w) => w.word === data.word)) return;
      state.words.unshift({
        word: data.word,
        status,
        level: data.level,
        difficulty: data.difficulty,
        favorite: false,
        data,
        review_stage: 0,
        review_at: status === "learned" ? nextReviewAt(0) : null,
        created_at: new Date().toISOString(),
      });
      write(state);
    },
    async toggleFavorite(word) {
      const state = read();
      const item = state.words.find((w) => w.word === word);
      if (item) item.favorite = !item.favorite;
      write(state);
    },
    async reviewWord(word, remembered) {
      const state = read();
      const item = state.words.find((w) => w.word === word);
      if (item) {
        item.review_stage = remembered ? item.review_stage + 1 : 0;
        item.review_at = nextReviewAt(item.review_stage);
      }
      write(state);
    },
    async listTests() {
      return read().tests;
    },
    async saveTest(result) {
      const state = read();
      state.tests.unshift({
        ...result,
        id: crypto.randomUUID(),
        created_at: new Date().toISOString(),
      });
      write(state);
    },
    async getStreak() {
      return read().streak;
    },
    async touchStreak() {
      const state = read();
      state.streak = computeStreak(state.streak);
      write(state);
      return state.streak;
    },
    async restoreStreak() {
      const state = read();
      state.streak = {
        ...state.streak,
        last_active: todayKey(new Date(Date.now() - 86400000)),
      };
      write(state);
      return state.streak;
    },
  };
}

/** Replaces the mirrored snapshot with what the cloud returned. */
export function mirrorSnapshot(storageKey: string, patch: Partial<LocalState>): void {
  writeLocal(storageKey, { ...readLocal(storageKey), ...patch });
}

export function computeStreak(streak: StreakState): StreakState {
  const today = todayKey();
  if (streak.last_active === today) return streak;
  const yesterday = todayKey(new Date(Date.now() - 86400000));
  const current = streak.last_active === yesterday ? streak.current_streak + 1 : 1;
  return {
    current_streak: current,
    best_streak: Math.max(current, streak.best_streak),
    last_active: today,
  };
}

export function cloudStore(userId: string): LexoraStore {
  return {
    isGuest: false,
    async getApiKey() {
      const { data } = await db()
        .from("ai_settings")
        .select("gemini_api_key")
        .eq("user_id", userId)
        .maybeSingle();
      return data?.gemini_api_key ?? "";
    },
    async setApiKey(key) {
      const { error } = await db()
        .from("ai_settings")
        .upsert({ user_id: userId, gemini_api_key: key, updated_at: new Date().toISOString() });
      if (error) throw error;
    },
    async clearApiKey() {
      const { error } = await db().from("ai_settings").delete().eq("user_id", userId);
      if (error) throw error;
    },
    async getDailyWord(day) {
      const { data } = await db()
        .from("daily_words")
        .select("data")
        .eq("user_id", userId)
        .eq("day", day)
        .maybeSingle();
      return (data?.data as WordData | undefined) ?? null;
    },
    async saveDailyWord(day, word) {
      const { error } = await db()
        .from("daily_words")
        .upsert(
          { user_id: userId, day, word: word.word, data: toJson(word) },
          { onConflict: "user_id,day" },
        );
      if (error) throw error;
    },
    async listUsedWords() {
      const { data, error } = await db().from("daily_words").select("word").eq("user_id", userId);
      if (error) throw error;
      return (data ?? []).map((row) => (row as { word: string }).word);
    },
    async listWords() {
      const { data, error } = await db()
        .from("user_words")
        .select("word,status,level,difficulty,favorite,data,review_stage,review_at,created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []).map((row) => rowToWord(row as Row));
    },
    async saveWord(data, status) {
      const { error } = await db().from("user_words").upsert(
        {
          user_id: userId,
          word: data.word,
          status,
          level: data.level,
          difficulty: data.difficulty,
          data: toJson(data),
          review_stage: 0,
          review_at: status === "learned" ? nextReviewAt(0) : null,
        },
        { onConflict: "user_id,word", ignoreDuplicates: true },
      );
      if (error) throw error;
    },
    async toggleFavorite(word) {
      const { data } = await db()
        .from("user_words")
        .select("favorite")
        .eq("user_id", userId)
        .eq("word", word)
        .maybeSingle();
      const { error } = await db()
        .from("user_words")
        .update({ favorite: !data?.favorite })
        .eq("user_id", userId)
        .eq("word", word);
      if (error) throw error;
    },
    async reviewWord(word, remembered) {
      const { data } = await db()
        .from("user_words")
        .select("review_stage")
        .eq("user_id", userId)
        .eq("word", word)
        .maybeSingle();
      const stage = remembered ? (data?.review_stage ?? 0) + 1 : 0;
      const { error } = await db()
        .from("user_words")
        .update({ review_stage: stage, review_at: nextReviewAt(stage) })
        .eq("user_id", userId)
        .eq("word", word);
      if (error) throw error;
    },
    async listTests() {
      const { data, error } = await db()
        .from("tests")
        .select("id,score,total,weak_words,created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as TestResult[];
    },
    async saveTest(result) {
      const { error } = await db().from("tests").insert({ user_id: userId, ...result });
      if (error) throw error;
    },
    async getStreak() {
      const { data } = await db()
        .from("streaks")
        .select("current_streak,best_streak,last_active")
        .eq("user_id", userId)
        .maybeSingle();
      return data ?? { current_streak: 0, best_streak: 0, last_active: null };
    },
    async touchStreak() {
      const current = await this.getStreak();
      const next = computeStreak(current);
      if (next !== current) {
        await db().from("streaks").upsert({
          user_id: userId,
          ...next,
          updated_at: new Date().toISOString(),
        });
      }
      return next;
    },
    async restoreStreak() {
      const current = await this.getStreak();
      const next: StreakState = {
        ...current,
        last_active: todayKey(new Date(Date.now() - 86400000)),
      };
      const { error } = await db().from("streaks").upsert({
        user_id: userId,
        current_streak: next.current_streak,
        best_streak: next.best_streak,
        last_active: next.last_active,
        updated_at: new Date().toISOString(),
      });
      if (error) throw error;
      return next;
    },
  };
}

const storeCache = new Map<string, LexoraStore>();

export function mirrorKey(userId: string): string {
  return `lexora.mirror.${userId}`;
}

export function getStore(userId: string | null): LexoraStore {
  const scope = userId ?? "guest";
  const existing = storeCache.get(scope);
  if (existing) return existing;
  const base = userId
    ? withOffline(cloudStore(userId), localStore(mirrorKey(userId), GUEST_API_KEY), userId)
    : localStore(GUEST_KEY);
  const store = withCache(base, scope);
  storeCache.set(scope, store);
  return store;
}

/** Moves guest progress (never the API key) into the signed-in account. */
export async function migrateGuestProgress(userId: string): Promise<boolean> {
  const state = readLocal(GUEST_KEY);
  const hasData =
    state.words.length > 0 || state.tests.length > 0 || Object.keys(state.daily).length > 0;
  if (!hasData) return false;
  const cloud = cloudStore(userId);
  for (const item of state.words) {
    try {
      await cloud.saveWord(item.data, item.status);
      if (item.favorite) await cloud.toggleFavorite(item.word);
    } catch {
      /* skip conflicting rows */
    }
  }
  for (const [day, word] of Object.entries(state.daily)) {
    try {
      await cloud.saveDailyWord(day, word);
    } catch {
      /* keep going */
    }
  }
  for (const test of state.tests) {
    try {
      await cloud.saveTest({ score: test.score, total: test.total, weak_words: test.weak_words });
    } catch {
      /* keep going */
    }
  }
  try {
    const streak = state.streak;
    if (streak.last_active) {
      await db().from("streaks").upsert({
        user_id: userId,
        current_streak: streak.current_streak,
        best_streak: streak.best_streak,
        last_active: streak.last_active,
        updated_at: new Date().toISOString(),
      });
    }
  } catch {
    /* keep going */
  }
  writeLocal(GUEST_KEY, emptyLocal());
  clearLexoraCache();
  return true;
}

export function dueForReview(words: UserWord[]): UserWord[] {
  const now = Date.now();
  return words
    .filter((w) => w.status === "learned")
    .filter((w) => !w.review_at || new Date(w.review_at).getTime() <= now)
    .sort((a, b) => (a.review_at ?? "").localeCompare(b.review_at ?? ""));
}
