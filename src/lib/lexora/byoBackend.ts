import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

/**
 * Shared Lexora cloud: every account and all progress live in this project.
 * A different project can still be pointed at from Settings (advanced), but the
 * default is always the shared cloud — accounts are never device-only.
 */
export interface BackendConfig {
  url: string;
  anonKey: string;
}

export const DEFAULT_BACKEND: BackendConfig = {
  url: "https://rwzvjaezwvjdbjdlhkcy.supabase.co",
  anonKey: "sb_publishable_Mep31uFRiNPq3VjM6BaZCw_FHwPjg6K",
};

const CONFIG_KEY = "lexora.backend.v1";
const AUTH_STORAGE_KEY = "lexora.backend.auth";

export type LexoraClient = SupabaseClient<Database>;

let cached: { signature: string; client: LexoraClient } | null = null;
const listeners = new Set<() => void>();

export function getBackendConfig(): BackendConfig {
  if (typeof window === "undefined") return DEFAULT_BACKEND;
  try {
    const raw = window.localStorage.getItem(CONFIG_KEY);
    if (!raw) return DEFAULT_BACKEND;
    const parsed = JSON.parse(raw) as Partial<BackendConfig>;
    if (!parsed.url || !parsed.anonKey) return DEFAULT_BACKEND;
    return { url: parsed.url, anonKey: parsed.anonKey };
  } catch {
    return DEFAULT_BACKEND;
  }
}

export function hasBackend(): boolean {
  return true;
}

/** New-format `sb_publishable_*` keys are opaque, not JWTs: send only `apikey`. */
function backendFetch(key: string): typeof fetch {
  return (input, init) => {
    const headers = new Headers(
      typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined,
    );
    if (init?.headers) new Headers(init.headers).forEach((v, k) => headers.set(k, v));
    if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
      headers.delete("Authorization");
    }
    headers.set("apikey", key);
    return fetch(input, { ...init, headers });
  };
}


export function normalizeBackendUrl(value: string): string {
  const trimmed = value.trim().replace(/\/+$/, "");
  if (!trimmed) return "";
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

export function saveBackendConfig(config: BackendConfig): void {
  window.localStorage.setItem(
    CONFIG_KEY,
    JSON.stringify({ url: normalizeBackendUrl(config.url), anonKey: config.anonKey.trim() }),
  );
  cached = null;
  listeners.forEach((fn) => fn());
}

export function clearBackendConfig(): void {
  window.localStorage.removeItem(CONFIG_KEY);
  window.localStorage.removeItem(AUTH_STORAGE_KEY);
  cached = null;
  listeners.forEach((fn) => fn());
}

export function onBackendChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getBackendClient(): LexoraClient | null {
  const config = getBackendConfig();
  if (!config) return null;
  const signature = `${config.url}|${config.anonKey}`;
  if (cached?.signature === signature) return cached.client;
  const client = createClient<Database>(config.url, config.anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: AUTH_STORAGE_KEY,
    },
  });
  cached = { signature, client };
  return client;
}

export function requireBackendClient(): LexoraClient {
  const client = getBackendClient();
  if (!client) {
    throw new Error("Conecta tu propia nube en Ajustes para usar cuentas y sincronización.");
  }
  return client;
}

/** Quick check that the URL + key work and the tables exist. */
export async function testBackend(config: BackendConfig): Promise<void> {
  const client = createClient<Database>(normalizeBackendUrl(config.url), config.anonKey.trim(), {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { error } = await client.from("user_words").select("word").limit(1);
  if (!error) return;
  const message = error.message ?? "";
  if (/does not exist|schema cache|relation/i.test(message)) {
    throw new Error(
      "La conexión funciona pero faltan las tablas. Copia el código de preparación y ejecútalo en tu panel.",
    );
  }
  if (/invalid api key|jwt|api key/i.test(message)) {
    throw new Error("La clave pública no es válida. Cópiala otra vez desde tu panel.");
  }
  throw new Error(message || "No pudimos conectar con tu nube.");
}

/** SQL the user runs once in their own project's SQL editor. */
export const BACKEND_SETUP_SQL = `-- Lexora: ejecuta esto una vez en tu propio proyecto (SQL Editor)
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text,
  display_name text,
  created_at timestamptz not null default now()
);

create table if not exists public.ai_settings (
  user_id uuid primary key references auth.users on delete cascade,
  gemini_api_key text,
  updated_at timestamptz not null default now()
);

create table if not exists public.daily_words (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  day date not null,
  word text not null,
  data jsonb not null,
  created_at timestamptz not null default now(),
  unique (user_id, day)
);

create table if not exists public.user_words (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  word text not null,
  status text not null default 'learned',
  level text,
  difficulty integer,
  favorite boolean not null default false,
  data jsonb not null,
  review_stage integer not null default 0,
  review_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, word)
);

create table if not exists public.tests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  score integer not null,
  total integer not null,
  weak_words text[] not null default '{}',
  answers jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.streaks (
  user_id uuid primary key references auth.users on delete cascade,
  current_streak integer not null default 0,
  best_streak integer not null default 0,
  last_active date,
  updated_at timestamptz not null default now()
);

grant select, insert, update, delete on public.profiles, public.ai_settings,
  public.daily_words, public.user_words, public.tests, public.streaks to authenticated;

alter table public.profiles enable row level security;
alter table public.ai_settings enable row level security;
alter table public.daily_words enable row level security;
alter table public.user_words enable row level security;
alter table public.tests enable row level security;
alter table public.streaks enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where tablename = 'profiles' and policyname = 'own profile') then
    create policy "own profile" on public.profiles for all to authenticated
      using (auth.uid() = id) with check (auth.uid() = id);
  end if;
  if not exists (select 1 from pg_policies where tablename = 'ai_settings' and policyname = 'own ai settings') then
    create policy "own ai settings" on public.ai_settings for all to authenticated
      using (auth.uid() = user_id) with check (auth.uid() = user_id);
  end if;
  if not exists (select 1 from pg_policies where tablename = 'daily_words' and policyname = 'own daily words') then
    create policy "own daily words" on public.daily_words for all to authenticated
      using (auth.uid() = user_id) with check (auth.uid() = user_id);
  end if;
  if not exists (select 1 from pg_policies where tablename = 'user_words' and policyname = 'own user words') then
    create policy "own user words" on public.user_words for all to authenticated
      using (auth.uid() = user_id) with check (auth.uid() = user_id);
  end if;
  if not exists (select 1 from pg_policies where tablename = 'tests' and policyname = 'own tests') then
    create policy "own tests" on public.tests for all to authenticated
      using (auth.uid() = user_id) with check (auth.uid() = user_id);
  end if;
  if not exists (select 1 from pg_policies where tablename = 'streaks' and policyname = 'own streaks') then
    create policy "own streaks" on public.streaks for all to authenticated
      using (auth.uid() = user_id) with check (auth.uid() = user_id);
  end if;
end $$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, display_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  insert into public.streaks (user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
end $$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
`;
