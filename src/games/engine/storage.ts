// Acesso ao armazenamento do aparelho (localStorage/sessionStorage) usado pelo motor. Toda leitura/escrita
// é protegida: modo privado, cota cheia ou storage bloqueado nunca quebram a partida.
import type { GameSlug } from "@/games/engine/types";

import {
  INTRO_MAX_PLAYS,
  PENDING_KEY_PREFIX,
  STAGE_RUN_KEY_PREFIX,
  appendStageRun,
  decodePending,
  decodeStageRun,
  encodePending,
  pendingKey,
  type PendingResult,
  type StageRunEntry,
} from "./logic";

function local(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function session(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

// --- Envios pendentes (localStorage por session_id) -------------------------------------------

export function savePending(entry: PendingResult): void {
  try {
    local()?.setItem(pendingKey(entry.sessionId), encodePending(entry));
  } catch {
    // sem espaço/sem permissão: o envio segue só em memória
  }
}

export function removePending(sessionId: string): void {
  try {
    local()?.removeItem(pendingKey(sessionId));
  } catch {
    // ignore
  }
}

export function hasPending(sessionId: string): boolean {
  try {
    return local()?.getItem(pendingKey(sessionId)) != null;
  } catch {
    return false;
  }
}

/** Pendentes válidos; os expirados ou corrompidos são apagados aqui. */
export function listPending(nowMs: number): PendingResult[] {
  const store = local();
  if (!store) return [];
  const out: PendingResult[] = [];
  try {
    const keys: string[] = [];
    for (let i = 0; i < store.length; i += 1) {
      const key = store.key(i);
      if (key?.startsWith(PENDING_KEY_PREFIX)) keys.push(key);
    }
    for (const key of keys) {
      const entry = decodePending(store.getItem(key), nowMs);
      if (entry) out.push(entry);
      else store.removeItem(key);
    }
  } catch {
    return out;
  }
  return out;
}

// --- Intro (some depois de 3 partidas daquele jogo) -------------------------------------------

const introKey = (slug: GameSlug) => `bt-intro-plays:${slug}`;

export function introPlays(slug: GameSlug): number {
  try {
    const n = Number(local()?.getItem(introKey(slug)) ?? "0");
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  } catch {
    return 0;
  }
}

export function shouldShowIntro(slug: GameSlug): boolean {
  return introPlays(slug) < INTRO_MAX_PLAYS;
}

export function countIntroPlay(slug: GameSlug): void {
  try {
    local()?.setItem(introKey(slug), String(Math.min(introPlays(slug) + 1, 99)));
  } catch {
    // ignore
  }
}

// --- Resultado da etapa (payloads das partidas no sessionStorage) -----------------------------

const stageRunKey = (stageId: string) => `${STAGE_RUN_KEY_PREFIX}${stageId}`;

export function readStageRun(stageId: string): StageRunEntry[] {
  try {
    return decodeStageRun(session()?.getItem(stageRunKey(stageId)) ?? null);
  } catch {
    return [];
  }
}

export function recordStageRun(stageId: string, entry: StageRunEntry): void {
  try {
    const next = appendStageRun(readStageRun(stageId), entry);
    session()?.setItem(stageRunKey(stageId), JSON.stringify(next));
  } catch {
    // ignore
  }
}

export function clearStageRun(stageId: string): void {
  try {
    session()?.removeItem(stageRunKey(stageId));
  } catch {
    // ignore
  }
}

// --- Escolha do jogo da revisão (por aparelho) -------------------------------------------------

const REVIEW_GAME_KEY = "bt-review-game";

export function readReviewGame(): "quick-quiz" | "match-pairs" | null {
  try {
    const v = local()?.getItem(REVIEW_GAME_KEY);
    return v === "quick-quiz" || v === "match-pairs" ? v : null;
  } catch {
    return null;
  }
}

export function writeReviewGame(value: "quick-quiz" | "match-pairs"): void {
  try {
    local()?.setItem(REVIEW_GAME_KEY, value);
  } catch {
    // ignore
  }
}
