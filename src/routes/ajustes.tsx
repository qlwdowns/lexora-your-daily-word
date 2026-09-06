import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Bell, BrainCircuit, CheckCircle2, Cloud, Copy, LogOut, Trash2, User } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import {
  BACKEND_SETUP_SQL,
  clearBackendConfig,
  getBackendConfig,
  normalizeBackendUrl,
  saveBackendConfig,
  testBackend,
} from "@/lib/lexora/byoBackend";
import { AppShell } from "@/components/lexora/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { useLexora } from "@/hooks/useLexora";
import { GeminiError, testApiKey } from "@/lib/lexora/gemini";
import { scheduleDailyReminder, cancelDailyReminder } from "@/lib/lexora/notifications";

export const Route = createFileRoute("/ajustes")({
  head: () => ({
    meta: [
      { title: "Ajustes — Lexora" },
      {
        name: "description",
        content:
          "Configura tu clave de Gemini, los recordatorios diarios y tu cuenta en Lexora.",
      },
      { property: "og:title", content: "Ajustes — Lexora" },
      {
        property: "og:description",
        content: "Tu clave de Gemini, tus recordatorios y tu cuenta, solo para ti.",
      },
    ],
  }),
  component: SettingsPage,
});

const REMINDER_KEY = "lexora.reminder";

function SettingsPage() {
  const { store, session, loading: authLoading, hasBackend, signOut } = useLexora();
  const navigate = useNavigate();
  const [savedKey, setSavedKey] = useState("");
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [reminderOn, setReminderOn] = useState(false);
  const [reminderTime, setReminderTime] = useState("09:00");
  const [backendUrl, setBackendUrl] = useState("");
  const [backendKey, setBackendKey] = useState("");
  const [showSql, setShowSql] = useState(false);
  const [backendBusy, setBackendBusy] = useState(false);

  useEffect(() => {
    const config = getBackendConfig();
    if (config) {
      setBackendUrl(config.url);
      setBackendKey(config.anonKey);
    }
  }, []);

  const connectBackend = async () => {
    const url = normalizeBackendUrl(backendUrl);
    const anonKey = backendKey.trim();
    if (!url || !anonKey) {
      toast.error("Pega la dirección y la clave pública de tu proyecto.");
      return;
    }
    setBackendBusy(true);
    try {
      await testBackend({ url, anonKey });
      saveBackendConfig({ url, anonKey });
      toast.success("¡Tu nube está conectada! Ya puedes crear tu cuenta.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No pudimos conectar con tu nube.");
    } finally {
      setBackendBusy(false);
    }
  };

  const disconnectBackend = async () => {
    await signOut();
    clearBackendConfig();
    setBackendUrl("");
    setBackendKey("");
    toast.success("Nube desconectada. Lexora sigue funcionando en este dispositivo.");
  };

  const copySql = async () => {
    try {
      await navigator.clipboard.writeText(BACKEND_SETUP_SQL);
      toast.success("Código copiado. Pégalo en el SQL Editor de tu proyecto.");
    } catch {
      setShowSql(true);
      toast.info("Copia el código manualmente desde el cuadro de abajo.");
    }
  };


  useEffect(() => {
    if (authLoading) return;
    void (async () => {
      setLoading(true);
      try {
        setSavedKey(await store.getApiKey());
      } finally {
        setLoading(false);
      }
    })();
  }, [store, authLoading]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(REMINDER_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { on?: boolean; time?: string };
        setReminderOn(Boolean(parsed.on));
        if (parsed.time) setReminderTime(parsed.time);
      }
    } catch {
      /* ignore */
    }
  }, []);

  const masked = savedKey ? `${savedKey.slice(0, 4)}••••••••••••${savedKey.slice(-4)}` : "";

  const save = async () => {
    const key = input.trim();
    if (key.length < 20) {
      toast.error("Esa clave parece incompleta. Revísala e inténtalo otra vez.");
      return;
    }
    setBusy(true);
    try {
      await store.setApiKey(key);
      setSavedKey(key);
      setInput("");
      toast.success("Clave guardada. Lexora ya puede crear tus palabras.");
    } catch {
      toast.error("No pudimos guardar la clave.");
    } finally {
      setBusy(false);
    }
  };

  const test = async () => {
    setBusy(true);
    try {
      const key = input.trim() || savedKey;
      await testApiKey(key);
      toast.success("¡Conexión correcta!");
    } catch (err) {
      toast.error(err instanceof GeminiError ? err.message : "No se pudo probar la conexión.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await store.clearApiKey();
      setSavedKey("");
      toast.success("Clave eliminada.");
    } catch {
      toast.error("No pudimos eliminar la clave.");
    } finally {
      setBusy(false);
    }
  };

  const updateReminder = async (on: boolean, time: string) => {
    setReminderOn(on);
    setReminderTime(time);
    window.localStorage.setItem(REMINDER_KEY, JSON.stringify({ on, time }));
    if (on) {
      const ok = await scheduleDailyReminder(time);
      if (!ok) {
        toast.info("Los recordatorios funcionan en la app instalada de Android.");
      } else {
        toast.success(`Te avisaremos cada día a las ${time}.`);
      }
    } else {
      await cancelDailyReminder();
    }
  };

  return (
    <AppShell>
      <header className="mb-5">
        <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Ajustes</h1>
        <p className="mt-1 text-sm text-muted-foreground">Tu cuenta, tu clave, tus recordatorios.</p>
      </header>

      <section className="card-surface animate-rise px-5 py-5 sm:px-6">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
            <BrainCircuit className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-lg font-bold">Inteligencia artificial</h2>
              {loading ? (
                <Skeleton className="h-5 w-24 rounded-full" />
              ) : savedKey ? (
                <Badge className="rounded-full border-0 bg-success/20 text-success">
                  <CheckCircle2 className="mr-1 h-3 w-3" />
                  Conectada
                </Badge>
              ) : (
                <Badge variant="secondary" className="rounded-full">
                  No configurada
                </Badge>
              )}
            </div>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Lexora usa tu propia clave de Gemini, solo para tu cuenta. Consigue una gratis en
              Google AI Studio y pégala aquí.
            </p>

            {savedKey && (
              <p className="mt-3 rounded-lg bg-muted px-3 py-2 font-mono text-xs text-muted-foreground">
                {masked}
              </p>
            )}

            <div className="mt-4 space-y-2">
              <Label htmlFor="gemini-key" className="text-xs">
                {savedKey ? "Reemplazar la clave" : "API key de Gemini"}
              </Label>
              <Input
                id="gemini-key"
                type="password"
                autoComplete="off"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="AIza..."
                className="rounded-xl font-mono"
              />
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                onClick={() => void save()}
                disabled={busy || input.trim().length === 0}
                className="rounded-xl"
              >
                Guardar API key
              </Button>
              <Button
                variant="secondary"
                onClick={() => void test()}
                disabled={busy || (!savedKey && input.trim().length === 0)}
                className="rounded-xl"
              >
                Probar conexión
              </Button>
              {savedKey && (
                <Button
                  variant="ghost"
                  onClick={() => void remove()}
                  disabled={busy}
                  className="rounded-xl text-destructive hover:text-destructive"
                >
                  <Trash2 className="mr-1 h-4 w-4" />
                  Eliminar API key
                </Button>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="card-surface animate-rise mt-4 px-5 py-5 sm:px-6">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/20 text-accent-foreground">
            <Bell className="h-5 w-5" />
          </span>
          <div className="flex-1">
            <h2 className="font-display text-lg font-bold">Recordatorio diario</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Un aviso al día para no perder tu racha.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2">
                <Switch
                  id="reminder"
                  checked={reminderOn}
                  onCheckedChange={(v) => void updateReminder(v, reminderTime)}
                />
                <Label htmlFor="reminder" className="text-sm">
                  Activado
                </Label>
              </div>
              <Input
                type="time"
                value={reminderTime}
                onChange={(e) => void updateReminder(reminderOn, e.target.value)}
                className="w-32 rounded-xl"
                aria-label="Hora del recordatorio"
              />
            </div>
          </div>
        </div>
      </section>

      <section className="card-surface animate-rise mt-4 px-5 py-5 sm:px-6">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
            <Cloud className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-lg font-bold">Tu propia nube</h2>
              {hasBackend ? (
                <Badge className="rounded-full border-0 bg-success/20 text-success">
                  <CheckCircle2 className="mr-1 h-3 w-3" />
                  Conectada
                </Badge>
              ) : (
                <Badge variant="secondary" className="rounded-full">
                  Sin conectar
                </Badge>
              )}
            </div>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Sin conectar nada, Lexora guarda todo en este dispositivo y funciona igual. Si quieres
              cuentas y sincronizar entre teléfonos, conecta tu propio proyecto gratuito: los datos
              son tuyos y nunca pasan por mí.
            </p>

            <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
              <li>
                Crea una cuenta gratuita en supabase.com (no piden tarjeta) y un proyecto nuevo.
              </li>
              <li>Abre el SQL Editor, pega el código de preparación de aquí abajo y ejecútalo.</li>
              <li>
                En Project Settings → API copia la URL del proyecto y la clave pública (anon /
                publishable) y pégalas aquí.
              </li>
            </ol>

            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => void copySql()} className="rounded-xl">
                <Copy className="mr-1 h-4 w-4" />
                Copiar código de preparación
              </Button>
              <Button
                variant="ghost"
                onClick={() => setShowSql((v) => !v)}
                className="rounded-xl"
              >
                {showSql ? "Ocultar código" : "Ver código"}
              </Button>
            </div>

            {showSql && (
              <Textarea
                readOnly
                value={BACKEND_SETUP_SQL}
                onFocus={(e) => e.currentTarget.select()}
                className="mt-3 h-48 rounded-xl font-mono text-xs"
                aria-label="Código de preparación"
              />
            )}

            <div className="mt-4 space-y-3">
              <div className="space-y-2">
                <Label htmlFor="backend-url" className="text-xs">
                  Dirección del proyecto
                </Label>
                <Input
                  id="backend-url"
                  value={backendUrl}
                  onChange={(e) => setBackendUrl(e.target.value)}
                  placeholder="https://xxxxxxxx.supabase.co"
                  autoComplete="off"
                  className="rounded-xl font-mono"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="backend-key" className="text-xs">
                  Clave pública
                </Label>
                <Input
                  id="backend-key"
                  type="password"
                  value={backendKey}
                  onChange={(e) => setBackendKey(e.target.value)}
                  placeholder="sb_publishable_... o eyJ..."
                  autoComplete="off"
                  className="rounded-xl font-mono"
                />
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                onClick={() => void connectBackend()}
                disabled={backendBusy}
                className="rounded-xl"
              >
                {hasBackend ? "Actualizar conexión" : "Conectar mi nube"}
              </Button>
              {hasBackend && (
                <Button
                  variant="ghost"
                  onClick={() => void disconnectBackend()}
                  disabled={backendBusy}
                  className="rounded-xl text-destructive hover:text-destructive"
                >
                  <Trash2 className="mr-1 h-4 w-4" />
                  Desconectar
                </Button>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="card-surface animate-rise mt-4 px-5 py-5 sm:px-6">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
            <User className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-lg font-bold">Cuenta</h2>
            {session ? (
              <>
                <p className="mt-1 truncate text-sm text-muted-foreground">{session.user.email}</p>
                <Button
                  variant="secondary"
                  className="mt-3 rounded-xl"
                  onClick={async () => {
                    await signOut();
                    toast.success("Sesión cerrada.");
                    void navigate({ to: "/" });
                  }}
                >
                  <LogOut className="mr-1 h-4 w-4" />
                  Cerrar sesión
                </Button>
              </>
            ) : (
              <>
                <p className="mt-1 text-sm text-muted-foreground">
                  {hasBackend
                    ? "Estás usando Lexora sin cuenta. Crea una en tu propia nube y tu progreso se sincronizará (tu clave de Gemini nunca se copia)."
                    : "Estás usando Lexora solo en este dispositivo, sin cuentas ni servidores. Para sincronizar, conecta tu propia nube arriba."}
                </p>
                {hasBackend && (
                  <Button asChild className="mt-3 rounded-xl">
                    <Link to="/auth">Crear cuenta o entrar</Link>
                  </Button>
                )}
              </>
            )}
          </div>
        </div>
      </section>
    </AppShell>
  );
}
