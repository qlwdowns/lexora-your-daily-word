import { isNativePlatform } from "./platform";

const REMINDER_ID = 4021;
const CHANNEL_ID = "lexora_daily";

interface LocalNotificationsPlugin {
  requestPermissions: () => Promise<{ display: string }>;
  schedule: (options: unknown) => Promise<unknown>;
  cancel: (options: { notifications: { id: number }[] }) => Promise<unknown>;
  createChannel?: (options: unknown) => Promise<unknown>;
}

/** Today's word, published by the widget helper, to enrich the reminder. */
function readWidgetWord(): { word: string; meaning_es: string } | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem("lexora.widget");
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { word?: string; meaning_es?: string };
    if (!parsed.word || !parsed.meaning_es) return null;
    return { word: parsed.word, meaning_es: parsed.meaning_es };
  } catch {
    return null;
  }
}

function plugin(): LocalNotificationsPlugin | undefined {
  if (typeof window === "undefined") return undefined;
  const cap = window as unknown as { Capacitor?: { Plugins?: Record<string, unknown> } };
  return cap.Capacitor?.Plugins?.["LocalNotifications"] as LocalNotificationsPlugin | undefined;
}

/** Schedules the daily reminder on Android via Capacitor. Returns false on web. */
export async function scheduleDailyReminder(time: string): Promise<boolean> {
  if (!isNativePlatform()) return false;
  const local = plugin();
  if (!local) return false;
  const [hourRaw, minuteRaw] = time.split(":");
  const hour = Number(hourRaw);
  const minute = Number(minuteRaw);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return false;
  try {
    const permission = await local.requestPermissions();
    if (permission.display !== "granted") return false;
    try {
      await local.createChannel?.({
        id: CHANNEL_ID,
        name: "Palabra del día",
        description: "Tu recordatorio diario de Lexora",
        importance: 4,
        visibility: 1,
        vibration: true,
      });
    } catch {
      /* channels only exist on Android 8+ */
    }
    await local.cancel({ notifications: [{ id: REMINDER_ID }] });
    const widget = readWidgetWord();
    await local.schedule({
      notifications: [
        {
          id: REMINDER_ID,
          title: widget ? `Lexora · ${widget.word}` : "Lexora · tu palabra de hoy",
          body: widget
            ? `${widget.word} — ${widget.meaning_es}. Ábrela y suma un día a tu racha.`
            : "Una palabra nueva te espera. Ábrela y suma un día a tu racha.",
          largeBody: widget
            ? `Hoy toca "${widget.word}": ${widget.meaning_es}. Escúchala, mira su ejemplo y guárdala en tus palabras.`
            : undefined,
          summaryText: "Palabra del día",
          smallIcon: "ic_stat_icon",
          channelId: CHANNEL_ID,
          group: "lexora_daily",
          autoCancel: true,
          ongoing: false,
          schedule: { on: { hour, minute }, repeats: true, allowWhileIdle: true },
        },
      ],
    });
    return true;
  } catch {
    return false;
  }
}

export async function cancelDailyReminder(): Promise<void> {
  const local = plugin();
  if (!local) return;
  try {
    await local.cancel({ notifications: [{ id: REMINDER_ID }] });
  } catch {
    /* nothing scheduled */
  }
}
