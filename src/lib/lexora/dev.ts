/**
 * Developer mode: extra maintenance tools meant only for development and
 * testing. Off by default and stored on the device.
 */
const DEV_KEY = "lexora.devmode.v1";

const listeners = new Set<() => void>();

export function isDevMode(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(DEV_KEY) === "1";
  } catch {
    return false;
  }
}

export function setDevMode(on: boolean): void {
  try {
    if (on) window.localStorage.setItem(DEV_KEY, "1");
    else window.localStorage.removeItem(DEV_KEY);
  } catch {
    /* ignore */
  }
  listeners.forEach((fn) => fn());
}

export function onDevModeChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
