import { isNativePlatform } from "./platform";
import type { WordData } from "./types";

interface PreferencesPlugin {
  set: (options: { key: string; value: string }) => Promise<void>;
}

function preferences(): PreferencesPlugin | undefined {
  if (typeof window === "undefined") return undefined;
  const cap = window as unknown as { Capacitor?: { Plugins?: Record<string, unknown> } };
  return cap.Capacitor?.Plugins?.["Preferences"] as PreferencesPlugin | undefined;
}

/**
 * Publishes today's word so the Android home-screen widget can render it.
 * Never throws: a widget problem must not break the app.
 */
export async function publishWidgetWord(word: WordData): Promise<void> {
  try {
    window.localStorage.setItem(
      "lexora.widget",
      JSON.stringify({ word: word.word, meaning_es: word.meaning_es }),
    );
  } catch {
    /* ignore */
  }
  if (!isNativePlatform()) return;
  const prefs = preferences();
  if (!prefs) return;
  try {
    await prefs.set({ key: "lexora_widget_word", value: word.word.toUpperCase() });
    await prefs.set({ key: "lexora_widget_meaning", value: word.meaning_es });
  } catch {
    /* widget stays with its previous content */
  }
}
