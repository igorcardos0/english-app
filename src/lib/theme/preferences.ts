/**
 * Preferências de aparência guardadas por aparelho (`localStorage`), lidas antes da pintura pelo
 * `THEME_INIT_SCRIPT` e alteradas por Perfil › Configurações. Módulo puro, seguro no servidor
 * (todas as leituras de `window` ficam atrás de `typeof window`).
 */
export const THEME_STORAGE_KEY = "bt-theme";
export const MOTION_STORAGE_KEY = "bt-motion";

export const THEME_PREFERENCES = ["system", "light", "dark"] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];
export type MotionPreference = "reduce" | "system";

const CHANGE_EVENT = "bt-preferences-change";
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Armazenamento indisponível (modo privado, cota): o atributo ainda vale para esta visita.
  }
}

export function isThemePreference(value: unknown): value is ThemePreference {
  return typeof value === "string" && (THEME_PREFERENCES as readonly string[]).includes(value);
}

export function readThemePreference(): ThemePreference {
  if (typeof window === "undefined") return "system";
  const stored = readStorage(THEME_STORAGE_KEY);
  return isThemePreference(stored) ? stored : "system";
}

export function readMotionPreference(): MotionPreference {
  if (typeof window === "undefined") return "system";
  return readStorage(MOTION_STORAGE_KEY) === "reduce" ? "reduce" : "system";
}

export function systemPrefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

/** Grava a preferência e aplica no `<html>` na hora ("system" remove o atributo). */
export function applyThemePreference(preference: ThemePreference): void {
  const root = document.documentElement;
  if (preference === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", preference);
  writeStorage(THEME_STORAGE_KEY, preference);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function applyMotionPreference(preference: MotionPreference): void {
  const root = document.documentElement;
  if (preference === "reduce") root.setAttribute("data-motion", "reduce");
  else root.removeAttribute("data-motion");
  writeStorage(MOTION_STORAGE_KEY, preference);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** `subscribe` para `useSyncExternalStore`: mudanças nesta aba, em outras abas e no sistema. */
export function subscribeToPreferences(onChange: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  const media =
    typeof window.matchMedia === "function" ? window.matchMedia(REDUCED_MOTION_QUERY) : null;
  media?.addEventListener("change", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
    media?.removeEventListener("change", onChange);
  };
}

/** JS que precisa decidir animação combina os dois sinais (brand-guide §8). */
export function shouldReduceMotion(): boolean {
  if (typeof document === "undefined") return false;
  return systemPrefersReducedMotion() || document.documentElement.dataset.motion === "reduce";
}
