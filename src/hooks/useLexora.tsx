import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { getStore, migrateGuestProgress, type LexoraStore } from "@/lib/lexora/store";
import { clearLexoraCache } from "@/lib/lexora/cache";

interface LexoraContextValue {
  session: Session | null;
  userId: string | null;
  loading: boolean;
  store: LexoraStore;
  signOut: () => Promise<void>;
}

const LexoraContext = createContext<LexoraContextValue | null>(null);

export function LexoraProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      setLoading(false);
      if (data.session?.user) void migrateGuestProgress(data.session.user.id);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      clearLexoraCache();
      if (event === "SIGNED_IN" && next?.user) {
        void migrateGuestProgress(next.user.id);
      }
    });
    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const userId = session?.user?.id ?? null;
  const store = useMemo(() => getStore(userId), [userId]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    clearLexoraCache();
    setSession(null);
  }, []);

  const value = useMemo(
    () => ({ session, userId, loading, store, signOut }),
    [session, userId, loading, store, signOut],
  );

  return <LexoraContext.Provider value={value}>{children}</LexoraContext.Provider>;
}

export function useLexora(): LexoraContextValue {
  const ctx = useContext(LexoraContext);
  if (!ctx) throw new Error("useLexora must be used inside LexoraProvider");
  return ctx;
}
