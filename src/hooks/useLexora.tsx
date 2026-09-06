import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { Context, ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { getStore, migrateGuestProgress, type LexoraStore } from "@/lib/lexora/store";
import { clearLexoraCache } from "@/lib/lexora/cache";
import { getBackendClient, onBackendChange } from "@/lib/lexora/byoBackend";

interface LexoraContextValue {
  session: Session | null;
  userId: string | null;
  loading: boolean;
  /** True when the user connected their own backend project in Settings. */
  hasBackend: boolean;
  store: LexoraStore;
  signOut: () => Promise<void>;
}

// Keep a single context instance even if this module is evaluated more than once
// (dev hot-reload / duplicated chunks), otherwise consumers see a null context.
const globalScope = globalThis as typeof globalThis & {
  __lexoraContext?: Context<LexoraContextValue | null>;
};
const LexoraContext =
  globalScope.__lexoraContext ?? createContext<LexoraContextValue | null>(null);
globalScope.__lexoraContext = LexoraContext;

export function LexoraProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [backendVersion, setBackendVersion] = useState(0);

  useEffect(() => onBackendChange(() => setBackendVersion((v) => v + 1)), []);

  useEffect(() => {
    const client = getBackendClient();
    if (!client) {
      clearLexoraCache();
      setSession(null);
      setLoading(false);
      return;
    }
    let mounted = true;
    setLoading(true);
    client.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      setLoading(false);
      if (data.session?.user) void migrateGuestProgress(data.session.user.id);
    });
    const { data: sub } = client.auth.onAuthStateChange((event, next) => {
      clearLexoraCache();
      setSession(next);
      if (event === "SIGNED_IN" && next?.user) {
        void migrateGuestProgress(next.user.id);
      }
    });
    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [backendVersion]);

  const userId = session?.user?.id ?? null;
  const store = useMemo(() => getStore(userId), [userId]);
  const hasBackend = useMemo(() => getBackendClient() !== null, [backendVersion]);

  const signOut = useCallback(async () => {
    await getBackendClient()?.auth.signOut();
    clearLexoraCache();
    setSession(null);
  }, []);

  const value = useMemo(
    () => ({ session, userId, loading, hasBackend, store, signOut }),
    [session, userId, loading, hasBackend, store, signOut],
  );

  return <LexoraContext.Provider value={value}>{children}</LexoraContext.Provider>;
}

export function useLexora(): LexoraContextValue {
  const ctx = useContext(LexoraContext);
  if (!ctx) throw new Error("useLexora must be used inside LexoraProvider");
  return ctx;
}
