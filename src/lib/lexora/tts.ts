export type Accent = "us" | "uk";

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
  return typeof window !== "undefined" && "speechSynthesis" in window;
}
