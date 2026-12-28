import type { CrtTheme, TextSizeStep } from "./types";

export const TEXT_SIZE_STORAGE_KEY = "default-co:text-size";
export const CRT_THEME_STORAGE_KEY = "default-co:crt-theme";

const listeners = new Set<() => void>();

function notifyPreferenceListeners(): void {
  listeners.forEach((listener) => listener());
}

export function subscribePreferences(listener: () => void): () => void {
  listeners.add(listener);
  if (typeof window !== "undefined") {
    window.addEventListener("storage", listener);
  }
  return () => {
    listeners.delete(listener);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", listener);
    }
  };
}

export function readStoredTextSize(): TextSizeStep {
  if (typeof window === "undefined") return 1;
  try {
    const raw = window.localStorage.getItem(TEXT_SIZE_STORAGE_KEY);
    if (raw === "0") return 0;
    if (raw === "1") return 1;
    if (raw === "2") return 2;
  } catch {
    // Ignore storage access errors in private/restricted browsers
  }
  return 1;
}

export function writeStoredTextSize(step: TextSizeStep): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(TEXT_SIZE_STORAGE_KEY, String(step));
  } catch {
    // Ignore storage quota or security errors
  }
  notifyPreferenceListeners();
}

export function readStoredCrtTheme(): CrtTheme {
  if (typeof window === "undefined") return "default";
  try {
    const raw = window.localStorage.getItem(CRT_THEME_STORAGE_KEY);
    if (raw === "default" || raw === "green" || raw === "amber") {
      return raw;
    }
  } catch {
    // Ignore storage access errors
  }
  return "default";
}

export function writeStoredCrtTheme(theme: CrtTheme): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CRT_THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage quota or security errors
  }
  notifyPreferenceListeners();
}
