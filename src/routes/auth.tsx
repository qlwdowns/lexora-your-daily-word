import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LexoraLogo } from "@/components/lexora/Logo";
import { isNativePlatform } from "@/lib/lexora/platform";
import { useLexora } from "@/hooks/useLexora";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Entrar en Lexora" },
      {
        name: "description",
        content: "Crea tu cuenta de Lexora para guardar y sincronizar tu vocabulario en inglés.",
      },
      { property: "og:title", content: "Entrar en Lexora" },
      {
        property: "og:description",
        content: "Guarda tu progreso de vocabulario y sincronízalo en todos tus dispositivos.",
      },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const { session } = useLexora();
  const [mode, setMode] = useState<"signin" | "signup">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [native, setNative] = useState(false);

  useEffect(() => setNative(isNativePlatform()), []);
  useEffect(() => {
    if (session) void navigate({ to: "/", replace: true });
  }, [session, navigate]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (error) throw error;
        toast.success("¡Cuenta creada! Tu progreso local se ha guardado en tu cuenta.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        toast.success("¡Bienvenido de nuevo!");
      }
      void navigate({ to: "/" });
    } catch (err) {
      const message = err instanceof Error ? err.message : "No se pudo completar la operación.";
      toast.error(
        /invalid login credentials/i.test(message)
          ? "Email o contraseña incorrectos."
          : /already registered/i.test(message)
            ? "Ese email ya tiene cuenta. Inicia sesión."
            : message,
      );
    } finally {
      setBusy(false);
    }
  };

  const google = async () => {
    setBusy(true);
    try {
      const result = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: window.location.origin,
      });
      if (result.error) {
        toast.error("No se pudo entrar con Google.");
        return;
      }
      if (result.redirected) return;
      void navigate({ to: "/" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md">
        <Link
          to="/"
          className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Seguir como invitado
        </Link>

        <div className="card-surface animate-rise px-6 py-8">
          <LexoraLogo />
          <h1 className="font-display mt-6 text-2xl font-extrabold">
            {mode === "signup" ? "Crea tu cuenta" : "Bienvenido de nuevo"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Guarda tu progreso y sincronízalo en todos tus dispositivos.
          </p>

          <form onSubmit={submit} className="mt-6 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="rounded-xl"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Contraseña</Label>
              <Input
                id="password"
                type="password"
                required
                minLength={6}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="rounded-xl"
              />
            </div>
            <Button type="submit" size="lg" disabled={busy} className="w-full rounded-xl">
              {mode === "signup" ? "Crear cuenta" : "Entrar"}
            </Button>
          </form>

          {!native && (
            <>
              <div className="my-5 flex items-center gap-3">
                <span className="h-px flex-1 bg-border" />
                <span className="text-xs text-muted-foreground">o</span>
                <span className="h-px flex-1 bg-border" />
              </div>
              <Button
                variant="secondary"
                size="lg"
                disabled={busy}
                onClick={() => void google()}
                className="w-full rounded-xl"
              >
                Continuar con Google
              </Button>
            </>
          )}

          <p className="mt-6 text-center text-sm text-muted-foreground">
            {mode === "signup" ? "¿Ya tienes cuenta?" : "¿Aún no tienes cuenta?"}{" "}
            <button
              onClick={() => setMode(mode === "signup" ? "signin" : "signup")}
              className="font-medium text-primary hover:underline"
            >
              {mode === "signup" ? "Inicia sesión" : "Créala aquí"}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
