import { isNativePlatform } from "./platform";

const REMINDER_ID = 4021;

interface LocalNotificationsPlugin {
  requestPermissions: () => Promise<{ display: string }>;
  schedule: (options: unknown) => Promise<unknown>;
  cancel: (options: { notifications: { id: number }[] }) => Promise<unknown>;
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
    await local.cancel({ notifications: [{ id: REMINDER_ID }] });
    await local.schedule({
      notifications: [
        {
          id: REMINDER_ID,
          title: "Lexora",
          body: "Tu palabra de hoy te está esperando.",
          schedule: { on: { hour, minute }, repeats: true, allowWhileIdle: true },
smallIcon: "ic_stat_icon",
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
