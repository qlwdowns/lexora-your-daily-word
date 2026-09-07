import { registerPlugin } from "@capacitor/core";

export type Accent = "us" | "uk";

interface NativeTtsPlugin {
  speak: (options: { text: string; accent: Accent }) => Promise<void>;
}

const LexoraTts = registerPlugin<NativeTtsPlugin>("LexoraTts");

function nativeTts(): NativeTtsPlugin | undefined {
  if (typeof window === "undefined") return undefined;
  const cap = window as unknown as {
    Capacitor?: {
      isNativePlatform?: () => boolean;
    };
  };
  if (!cap.Capacitor?.isNativePlatform?.()) return undefined;
  return LexoraTts;
}

function pickVoice(accent: Accent): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  const tag = accent === "uk" ? /en-GB/i : /en-US/i;
  return (
    voices.find((v) => tag.test(v.lang) && /natural|google|samantha|aria|daniel/i.test(v.name)) ??
    voices.find((v) => tag.test(v.lang)) ??
    voices.find((v) => /^en/i.test(v.lang)) ??
    null
  );
}

export function speak(text: string, accent: Accent = "us"): void {
  const plugin = nativeTts();
  if (plugin) {
    void plugin.speak({ text, accent }).catch(() => speakInBrowser(text, accent));
    return;
  }
  speakInBrowser(text, accent);
}

function speakInBrowser(text: string, accent: Accent): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const voice = pickVoice(accent);
    if (voice) utterance.voice = voice;
    utterance.lang = voice?.lang ?? (accent === "uk" ? "en-GB" : "en-US");
    utterance.rate = 0.92;
    window.speechSynthesis.speak(utterance);
  } catch {
    /* audio not available */
  }
}

export function supportsSpeech(): boolean {
  return Boolean(nativeTts()) || (typeof window !== "undefined" && "speechSynthesis" in window);
}
