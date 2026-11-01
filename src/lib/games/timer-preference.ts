/**
 * "Mais tempo nos jogos com cronômetro" (contrato O2-FE-02 §7.8; jogos/README.md › "Mais tempo"). Preferência por
 * aparelho (`localStorage`, chave `bt-game-timer`). Só o Quiz relâmpago lê. Módulo puro e seguro no servidor.
 */
export const GAME_TIMER_STORAGE_KEY = "bt-game-timer";
export const GAME_TIMER_PREFERENCES = ["default", "double", "off"] as const;
export type GameTimerPreference = (typeof GAME_TIMER_PREFERENCES)[number];

export const GAME_TIMER_LABELS: Readonly<Record<GameTimerPreference, string>> = Object.freeze({
  default: "Padrão",
  double: "Tempo em dobro",
  off: "Sem cronômetro",
});

const CHANGE_EVENT = "bt-game-timer-change";

export function isGameTimerPreference(value: unknown): value is GameTimerPreference {
  return typeof value === "string" && (GAME_TIMER_PREFERENCES as readonly string[]).includes(value);
}

export function readGameTimerPreference(): GameTimerPreference {
  if (typeof window === "undefined") return "default";
  try {
    const stored = window.localStorage.getItem(GAME_TIMER_STORAGE_KEY);
    return isGameTimerPreference(stored) ? stored : "default";
  } catch {
    return "default";
  }
}

export function writeGameTimerPreference(value: GameTimerPreference): void {
  if (typeof window === "undefined" || !isGameTimerPreference(value)) return;
  try {
    window.localStorage.setItem(GAME_TIMER_STORAGE_KEY, value);
  } catch {
    // Armazenamento indisponível (modo privado, cota): vale só nesta visita.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** `subscribe` para `useSyncExternalStore` (esta aba e outras abas). */
export function subscribeToGameTimer(onChange: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** Segundos por pergunta para o tempo base do jogo; `null` = sem cronômetro. */
export function timerSecondsFor(base: number, preference: GameTimerPreference): number | null {
  if (preference === "off") return null;
  return preference === "double" ? base * 2 : base;
}
