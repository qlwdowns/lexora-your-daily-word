import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Bell,
  BrainCircuit,
  CheckCircle2,
  Cloud,
  Copy,
  GraduationCap,
  LayoutGrid,
  LogOut,
  Trash2,
  User,
  Wrench,
} from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { BACKEND_SETUP_SQL } from "@/lib/lexora/byoBackend";
import { AppShell } from "@/components/lexora/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { useLexora } from "@/hooks/useLexora";
import { GeminiError, testApiKey } from "@/lib/lexora/gemini";
import {
  AI_PROVIDERS,
  PROVIDER_INFO,
  getProvider,
  setProvider,
  type AiProvider,
} from "@/lib/lexora/provider";
import { scheduleDailyReminder, cancelDailyReminder } from "@/lib/lexora/notifications";
import { getLevels, setLevels } from "@/lib/lexora/prefs";
import { isDevMode, setDevMode } from "@/lib/lexora/dev";
import { ALL_LEVELS, LEVEL_LABELS, type Level } from "@/lib/lexora/types";

import { isNativePlatform } from "@/lib/lexora/platform";
import { canPinWidget, pinWidget } from "@/lib/lexora/widget";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/ajustes")({
  head: () => ({
    meta: [
      { title: "Ajustes — Lexora" },
      {
        name: "description",
        content: "Elige tu servicio de IA (Gemini, Groq u OpenRouter), los recordatorios diarios y tu cuenta.",
      },
      { property: "og:title", content: "Ajustes — Lexora" },
      {
        property: "og:description",
        content: "Tu clave de IA, tus recordatorios y tu cuenta, solo para ti.",
      },
    ],
  }),
  component: SettingsPage,
});

const REMINDER_KEY = "lexora.reminder";

function SettingsPage() {
  const { store, session, loading: authLoading, signOut } = useLexora();
  const navigate = useNavigate();
  const [savedKey, setSavedKey] = useState("");
  const [provider, setProviderState] = useState<AiProvider>("gemini");

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [reminderOn, setReminderOn] = useState(false);
  const [reminderTime, setReminderTime] = useState("09:00");
  const [showSql, setShowSql] = useState(false);
  const [canPin, setCanPin] = useState(false);
  const [devMode, setDevModeState] = useState(false);

  const [levels, setLevelsState] = useState<Level[]>(["B1", "B2"]);

  useEffect(() => {
    void canPinWidget().then(setCanPin);
  }, []);

  useEffect(() => {
    setLevelsState(getLevels());
    setProviderState(getProvider());
    setDevModeState(isDevMode());
  }, []);


  const toggleLevel = (level: Level) => {
    const next = levels.includes(level) ? levels.filter((l) => l !== level) : [...levels, level];
    if (next.length === 0) {
      toast.error("Elige al menos un nivel.");
      return;
    }
    const ordered = ALL_LEVELS.filter((l) => next.includes(l));
    setLevelsState(ordered);
    setLevels(ordered);
    toast.success(`Niveles guardados: ${ordered.join(", ")}.`);
  };

  const wipeWords = async () => {
    if (!window.confirm("¿Borrar todas tus palabras guardadas? Tu racha no se toca.")) return;
    setBusy(true);
    try {
      await store.clearWords();
      toast.success("Palabras borradas.");
    } catch {
      toast.error("No pudimos borrar las palabras. Inténtalo otra vez.");
    } finally {
      setBusy(false);
    }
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
        <p className="mt-1 text-sm text-muted-foreground">
          Tu cuenta, tu clave, tus recordatorios.
        </p>
      </header>

      <section className="card-surface animate-rise px-5 py-5 sm:px-6">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/20 text-accent-foreground">
            <GraduationCap className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-lg font-bold">Niveles de vocabulario</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Elige primero tu nivel (puedes marcar varios). Tus palabras diarias se crearán solo
              con esos niveles.
            </p>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {ALL_LEVELS.map((level) => {
                const active = levels.includes(level);
                return (
                  <button
                    key={level}
                    onClick={() => toggleLevel(level)}
                    aria-pressed={active}
                    className={cn(
                      "flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-all",
                      active
                        ? "border-primary bg-primary/10"
                        : "border-border hover:border-primary/40 hover:bg-secondary/50",
                    )}
                  >
                    <span>
                      <span className="font-display block text-base font-bold">{level}</span>
                      <span className="text-xs text-muted-foreground">{LEVEL_LABELS[level]}</span>
                    </span>
                    {active && <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />}
                  </button>
                );
              })}
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Seleccionados:{" "}
              <span className="font-semibold text-foreground">{levels.join(", ")}</span>
            </p>
          </div>
        </div>
      </section>

      <section className="card-surface animate-rise mt-4 px-5 py-5 sm:px-6">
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
              Elige el servicio de inteligencia artificial que quieras y pega su clave. Solo se usa
              en tu cuenta.
            </p>

            <div className="mt-4 grid gap-2 sm:grid-cols-3">
              {AI_PROVIDERS.map((p) => {
                const active = provider === p;
                return (
                  <button
                    key={p}
                    onClick={() => {
                      setProviderState(p);
                      setProvider(p);
                      toast.success(`Servicio elegido: ${PROVIDER_INFO[p].label}.`);
                    }}
                    aria-pressed={active}
                    className={cn(
                      "rounded-xl border px-4 py-3 text-left transition-all",
                      active
                        ? "border-primary bg-primary/10"
                        : "border-border hover:border-primary/40 hover:bg-secondary/50",
                    )}
                  >
                    <span className="font-display flex items-center justify-between gap-2 text-sm font-bold">
                      {PROVIDER_INFO[p].label}
                      {active && <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />}
                    </span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {PROVIDER_INFO[p].hint}
                    </span>
                  </button>
                );
              })}
            </div>

            {savedKey && (
              <p className="mt-3 rounded-lg bg-muted px-3 py-2 font-mono text-xs text-muted-foreground">
                {masked}
              </p>
            )}

            <div className="mt-4 space-y-2">
              <Label htmlFor="ai-key" className="text-xs">
                {savedKey
                  ? "Reemplazar la clave"
                  : `API key de ${PROVIDER_INFO[provider].label}`}
              </Label>
              <Input
                id="ai-key"
                type="password"
                autoComplete="off"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={PROVIDER_INFO[provider].placeholder}
                className="rounded-xl font-mono"
              />
              <p className="text-xs text-muted-foreground">
                Consíguela en {PROVIDER_INFO[provider].where}.
              </p>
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
              Un aviso al día para no perder tu racha. En Android llega aunque la app esté cerrada,
              con la palabra del día dentro del aviso.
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

      <section className="card-surface animate-rise mt-4 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2.5">
          <Cloud className="h-4 w-4 shrink-0 text-primary" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">Nube de Lexora</p>
            <p className="truncate text-xs text-muted-foreground">
              Tu progreso se guarda en la nube compartida.
            </p>
          </div>
          <Badge className="shrink-0 rounded-full border-0 bg-success/20 text-success">Activa</Badge>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Copiar código de preparación"
            onClick={() => void copySql()}
            className="h-8 w-8 shrink-0 rounded-lg"
          >
            <Copy className="h-4 w-4" />
          </Button>
        </div>
        {showSql && (
          <Textarea
            readOnly
            value={BACKEND_SETUP_SQL}
            onFocus={(e) => e.currentTarget.select()}
            className="mt-3 h-40 rounded-xl font-mono text-xs"
            aria-label="Código de preparación"
          />
        )}
      </section>

      <section className="card-surface animate-rise mt-4 px-5 py-5 sm:px-6">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
            <Wrench className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-lg font-bold">Opciones de desarrollador</h2>
            <p className="mt-1.5 rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
              Aviso: esta función está destinada exclusivamente a tareas de desarrollo y pruebas. Se
              recomienda mantenerla desactivada salvo que sea necesaria.
            </p>
            <div className="mt-3 flex items-center gap-2">
              <Switch
                id="devmode"
                checked={devMode}
                onCheckedChange={(v) => {
                  setDevModeState(v);
                  setDevMode(v);
                  toast.success(v ? "Opciones de desarrollador activadas." : "Desactivadas.");
                }}
              />
              <Label htmlFor="devmode" className="text-sm">
                Activado
              </Label>
            </div>

            {devMode && (
              <div className="mt-4 space-y-3 border-t border-border pt-4">
                <div>
                  <p className="text-sm font-semibold">Borrar mis palabras</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Elimina todas tus palabras guardadas, aquí y en la nube. No afecta a tu racha,
                    tus días ni tus tests.
                  </p>
                  <Button
                    variant="ghost"
                    disabled={busy}
                    onClick={() => void wipeWords()}
                    className="mt-2 rounded-xl text-destructive hover:text-destructive"
                  >
                    <Trash2 className="mr-1 h-4 w-4" />
                    Borrar todas mis palabras
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Recuperación de racha sin límite: puedes recuperarla las veces que quieras, aunque
                  la perdieras hace días (se recupera hasta el día en que se perdió).
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="card-surface animate-rise mt-4 px-5 py-5 sm:px-6">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/20 text-accent-foreground">
            <LayoutGrid className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-lg font-bold">Widget de la palabra del día</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Pon la palabra de hoy en tu pantalla de inicio. Es pequeño (2x1), puedes cambiar su
              tamaño manteniéndolo pulsado y arrastrando los bordes, y al tocarlo se abre Lexora.
            </p>
            {canPin && (
              <Button
                className="mt-3 rounded-xl"
                onClick={async () => {
                  const ok = await pinWidget();
                  toast[ok ? "success" : "error"](
                    ok
                      ? "Confirma en tu pantalla de inicio para añadir el widget."
                      : "Tu launcher no pudo añadirlo. Añádelo manualmente desde “Widgets”.",
                  );
                }}
              >
                <LayoutGrid className="mr-1 h-4 w-4" />
                Añadir widget
              </Button>
            )}
            <ol className="mt-3 space-y-1.5 text-sm text-muted-foreground">
              <li>1. Mantén pulsado un espacio libre de tu pantalla de inicio.</li>
              <li>2. Toca “Widgets” y busca Lexora.</li>
              <li>3. Arrastra el widget “Palabra del día” donde quieras.</li>
            </ol>
            {!isNativePlatform() && (
              <p className="mt-3 rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
                El widget aparece en la app instalada de Android.
              </p>
            )}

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
                  Estás usando Lexora sin cuenta. Regístrate con tu Gmail y una contraseña y tu
                  progreso se guardará en la nube (tu clave de IA nunca se copia).
                </p>
                <Button asChild className="mt-3 rounded-xl">
                  <Link to="/auth">Crear cuenta o entrar</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </section>
    </AppShell>
  );
}
