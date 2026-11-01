// src/games/engine/logic.ts — lógica PURA do motor de jogo (sem React, sem DOM, sem relógio próprio).
// Semântica de item e de contagens: contrato O2-FE-02 §2, §3 e §3.1; banco: docs/dados/gamificacao.md §3.
import type { GameRound, GameSlug } from "@/games/engine/types";
import type {
  CompletionPayload,
  GameResultPayload,
  NewAchievement,
  XpSettings,
} from "@/lib/study/types";

import type { Rng } from "./random";

export const MAX_LIVES = 5;
/** O motor encerra a partida 1,2 s depois da condição de fim (contrato §3.1). */
export const END_DELAY_MS = 1200;
/** Reenvio automático do resultado (README › Estados do envio): 2 s, 5 s, 10 s; depois só manual. */
export const RETRY_DELAYS_MS: readonly number[] = [2000, 5000, 10000];
/** Folga somada ao tempo mínimo do servidor antes de enviar (latência e arredondamento). */
export const SUBMIT_SAFETY_MS = 600;
/** O servidor expira a sessão em 60 min: depois disso um resultado guardado não serve mais. */
export const PENDING_TTL_MS = 60 * 60 * 1000;
export const PENDING_KEY_PREFIX = "bt-pending-result:";
/** Intervalo mínimo entre anúncios da região aria-live do jogo. */
export const ANNOUNCE_INTERVAL_MS = 1000;
/** A Intro some depois de 3 partidas daquele jogo. */
export const INTRO_MAX_PLAYS = 3;

// ---------------------------------------------------------------------------------------------
// Reducer da partida
// ---------------------------------------------------------------------------------------------

export type MatchPhase = "loading" | "insufficient" | "intro" | "playing" | "paused" | "ended";
export type MatchOutcome = "won" | "lost";

export type MatchState = {
  phase: MatchPhase;
  /** ids dos itens da rodada, na ordem */
  itemIds: readonly string[];
  lives: number;
  /** vidas perdidas = p_wrong */
  livesLost: number;
  combo: number;
  maxCombo: number;
  /** resultado gravado de cada item resolvido: correct && item nunca perdeu vida */
  resolved: Readonly<Record<string, boolean>>;
  /** itens que perderam vida por loseLife(itemId) */
  marked: Readonly<Record<string, true>>;
  hintsUsed: number;
  /** condição de fim atingida (o motor muda para "ended" 1,2 s depois) */
  outcome: MatchOutcome | null;
  /** número de eventos que mudaram vidas/combo (para o HUD reagir) */
  version: number;
};

export type MatchAction =
  | { type: "insufficient" }
  | { type: "ready"; itemIds: readonly string[] }
  | { type: "start" }
  | { type: "pause" }
  | { type: "resume" }
  | { type: "resolve"; itemId: string; correct: boolean }
  | { type: "loseLife"; itemId: string | null }
  | { type: "breakCombo" }
  | { type: "hint" }
  | { type: "end" };

export function createMatchState(itemIds: readonly string[] = []): MatchState {
  return {
    phase: "loading",
    itemIds,
    lives: MAX_LIVES,
    livesLost: 0,
    combo: 0,
    maxCombo: 0,
    resolved: {},
    marked: {},
    hintsUsed: 0,
    outcome: null,
    version: 0,
  };
}

/** Entrada do tabuleiro vale? (jogando e sem condição de fim). */
export function acceptsInput(state: MatchState): boolean {
  return state.phase === "playing" && state.outcome === null;
}

function withOutcome(state: MatchState): MatchState {
  if (state.lives <= 0) return { ...state, outcome: "lost" };
  const all = state.itemIds.length > 0 && state.itemIds.every((id) => id in state.resolved);
  return all ? { ...state, outcome: "won" } : state;
}

export function matchReducer(state: MatchState, action: MatchAction): MatchState {
  switch (action.type) {
    case "insufficient":
      return state.phase === "loading" ? { ...state, phase: "insufficient" } : state;
    case "ready":
      return state.phase === "loading"
        ? { ...createMatchState(action.itemIds), phase: "intro" }
        : state;
    case "start":
      return state.phase === "intro" ? { ...state, phase: "playing" } : state;
    case "pause":
      return state.phase === "playing" && state.outcome === null
        ? { ...state, phase: "paused" }
        : state;
    case "resume":
      return state.phase === "paused" ? { ...state, phase: "playing" } : state;
    case "end":
      return state.outcome !== null && state.phase !== "ended"
        ? { ...state, phase: "ended" }
        : state;
    case "breakCombo":
      if (!acceptsInput(state) || state.combo === 0) return state;
      return { ...state, combo: 0, version: state.version + 1 };
    case "hint":
      if (!acceptsInput(state)) return state;
      return { ...state, hintsUsed: state.hintsUsed + 1 };
    case "resolve": {
      if (!acceptsInput(state)) return state;
      const { itemId, correct } = action;
      if (!state.itemIds.includes(itemId) || itemId in state.resolved) return state;
      const alreadyLost = itemId in state.marked;
      const costsLife = !correct && !alreadyLost;
      const lives = costsLife ? Math.max(0, state.lives - 1) : state.lives;
      const combo = correct ? state.combo + 1 : 0;
      return withOutcome({
        ...state,
        lives,
        livesLost: MAX_LIVES - lives,
        combo,
        maxCombo: Math.max(state.maxCombo, combo),
        resolved: { ...state.resolved, [itemId]: correct && !alreadyLost },
        version: state.version + 1,
      });
    }
    case "loseLife": {
      if (!acceptsInput(state)) return state;
      const { itemId } = action;
      const markable =
        itemId !== null && state.itemIds.includes(itemId) && !(itemId in state.resolved);
      const lives = Math.max(0, state.lives - 1);
      return withOutcome({
        ...state,
        lives,
        livesLost: MAX_LIVES - lives,
        combo: 0,
        marked: markable ? { ...state.marked, [itemId]: true } : state.marked,
        version: state.version + 1,
      });
    }
    default:
      return state;
  }
}

/** Itens resolvidos (para o progresso do HUD). */
export function resolvedCount(state: MatchState): number {
  return Object.keys(state.resolved).length;
}

/** Itens resolvidos como acerto (sem perder vida neles) = p_correct. */
export function correctCount(state: MatchState): number {
  return Object.values(state.resolved).filter(Boolean).length;
}

/** Partida perfeita: venceu sem perder vida e acertou todos os itens. */
export function isPerfect(state: MatchState): boolean {
  return (
    state.outcome === "won" && state.livesLost === 0 && correctCount(state) === state.itemIds.length
  );
}

/**
 * Payload de `complete_game_session` válido para o servidor (contrato §2):
 * - items = itens da rodada; correct = resolvidos sem perder vida; wrong = vidas perdidas (0..5);
 * - wordResults: itens resolvidos e itens marcados por loseLife (derrota: os não alcançados ficam fora);
 *   uma entrada por palavra (qualquer erro da palavra = errou), só {wordId, correct}, no máximo 50.
 */
export function buildCompletionPayload(
  round: GameRound<unknown>,
  state: MatchState,
): CompletionPayload {
  const items = round.items.length;
  const byWord = new Map<string, boolean>();
  for (const item of round.items) {
    if (!item.wordId) continue;
    let outcome: boolean | undefined;
    if (item.id in state.resolved) outcome = state.resolved[item.id] === true;
    else if (item.id in state.marked) outcome = false;
    if (outcome === undefined) continue;
    byWord.set(item.wordId, (byWord.get(item.wordId) ?? true) && outcome);
  }
  const wordResults = [...byWord.entries()]
    .slice(0, Math.min(50, items))
    .map(([wordId, correct]) => ({ wordId, correct }));
  const correct = Math.min(
    items,
    round.items.filter((item) => state.resolved[item.id] === true).length,
  );
  const wrong = Math.min(MAX_LIVES, Math.max(0, state.livesLost));
  return { items, correct, wrong, wordResults };
}

/** Itens errados (resolvidos com erro ou marcados), para "Palavras para reforçar". */
export function missedItemIds(round: GameRound<unknown>, state: MatchState): string[] {
  return round.items
    .filter(
      (item) =>
        (item.id in state.resolved && state.resolved[item.id] === false) ||
        (!(item.id in state.resolved) && item.id in state.marked),
    )
    .map((item) => item.id);
}

// ---------------------------------------------------------------------------------------------
// Tempo mínimo antifraude
// ---------------------------------------------------------------------------------------------

/** Tempo mínimo do servidor em ms: greatest(min_seconds, min_seconds_per_item × items). */
export function minDurationMs(
  gameType: { minSeconds: number; minSecondsPerItem: number },
  items: number,
): number {
  const seconds = Math.max(gameType.minSeconds, gameType.minSecondsPerItem * Math.max(0, items));
  return Math.ceil(seconds * 1000);
}

/**
 * Quanto ainda esperar antes de enviar (ms ≥ 0). Medido pelo relógio monotônico do cliente desde que a resposta
 * de `start_game_session` chegou — o `started_at` do servidor é anterior a esse instante, então o servidor
 * sempre vê pelo menos esse tempo (sem depender do relógio do aparelho).
 */
export function submitWaitMs(minMs: number, elapsedSinceStartMs: number): number {
  return Math.max(0, Math.ceil(minMs + SUBMIT_SAFETY_MS - elapsedSinceStartMs));
}

// ---------------------------------------------------------------------------------------------
// XP exibido (o servidor manda; a tela só detalha)
// ---------------------------------------------------------------------------------------------

export type XpLine = { label: string; value: number };

/**
 * Linhas do bloco de XP do ResultPanel a partir de `settings` e do `xp_awarded` real:
 * "Jogo concluído +base", "Acertos +c", "Partida perfeita +bônus" e, quando o teto diário cortou,
 * "Limite diário atingido −x". A soma das linhas é sempre `xpAwarded`.
 */
export function xpBreakdown(
  settings: XpSettings,
  counts: { correct: number; items: number; wrong: number },
  xpAwarded: number,
): XpLine[] {
  if (counts.wrong >= MAX_LIVES) return [];
  const base = Math.min(settings.gameBase, settings.gameCap);
  const perCorrect = Math.max(
    0,
    Math.min(
      settings.gameBase + settings.perCorrect * Math.max(0, counts.correct),
      settings.gameCap,
    ) - base,
  );
  const perfect = counts.wrong === 0 && counts.correct === counts.items ? settings.perfectBonus : 0;
  const lines: XpLine[] = [{ label: "Jogo concluído", value: base }];
  if (perCorrect > 0) lines.push({ label: "Acertos", value: perCorrect });
  if (perfect > 0) lines.push({ label: "Partida perfeita", value: perfect });
  const raw = base + perCorrect + perfect;
  const awarded = Math.max(0, xpAwarded);
  if (awarded < raw) lines.push({ label: "Limite diário atingido", value: awarded - raw });
  return lines;
}

export function formatXpLine(line: XpLine): string {
  return line.value >= 0 ? `+${line.value}` : `−${Math.abs(line.value)}`;
}

// ---------------------------------------------------------------------------------------------
// Linhas de sequência / meta / protetor e fila de celebrações (estudar.md › Resultado da etapa)
// ---------------------------------------------------------------------------------------------

/**
 * "Meta batida agora": o banco não devolve `reached_now`. Derivamos: meta atingida e, sem os segundos desta
 * partida (o servidor soma no máx. 900 s), o total do dia podia estar abaixo da meta (na dúvida, celebra).
 */
export function dailyGoalReachedNow(
  goal: { minutesToday: number; goalMinutes: number; reached: boolean },
  durationSeconds: number,
): boolean {
  if (!goal.reached) return false;
  const added = Math.min(Math.max(0, Math.floor(durationSeconds)), 900);
  // minutes_today é truncado: o menor total possível antes desta partida é minutesToday × 60 − added.
  const minSecondsBefore = goal.minutesToday * 60 - added;
  return minSecondsBefore < goal.goalMinutes * 60;
}

export type ResultLine =
  | { kind: "streak"; text: string }
  | { kind: "freeze"; text: string }
  | { kind: "goal"; text: string; reached: boolean };

/** Linhas que só aparecem quando o payload indica mudança. */
export function resultLines(payload: GameResultPayload, durationSeconds: number): ResultLine[] {
  if (payload.status !== "completed") return [];
  const lines: ResultLine[] = [];
  if (payload.streak.extended) {
    lines.push({
      kind: "streak",
      text: `Sequência: ${payload.streak.current} ${payload.streak.current === 1 ? "dia" : "dias"} (+1 hoje)`,
    });
  }
  if (payload.streak.freezesUsed > 0) {
    lines.push({ kind: "freeze", text: "Protetor de sequência usado" });
  }
  if (dailyGoalReachedNow(payload.dailyGoal, durationSeconds)) {
    lines.push({ kind: "goal", text: "Meta do dia batida!", reached: true });
  } else if (!payload.dailyGoal.reached) {
    lines.push({
      kind: "goal",
      text: `Meta do dia: ${payload.dailyGoal.minutesToday}/${payload.dailyGoal.goalMinutes} min`,
      reached: false,
    });
  }
  return lines;
}

export type Celebration =
  { kind: "achievement"; code: string; title: string } | { kind: "level-up"; level: number };

/**
 * Fila de celebrações em Dialog (ordem fixa: conquistas novas, uma por vez, e por último "subiu de nível").
 * XP, sequência e meta são linhas do ResultPanel; "etapa concluída" é a própria tela de resultado.
 */
export function buildCelebrationQueue(
  payloads: readonly Pick<GameResultPayload, "newAchievements" | "levelUp" | "level">[],
): Celebration[] {
  const seen = new Set<string>();
  const achievements: Celebration[] = [];
  let level: number | null = null;
  for (const payload of payloads) {
    for (const ach of payload.newAchievements) {
      if (seen.has(ach.code)) continue;
      seen.add(ach.code);
      achievements.push({ kind: "achievement", code: ach.code, title: ach.title });
    }
    if (payload.levelUp) level = Math.max(level ?? 0, payload.level);
  }
  return level === null ? achievements : [...achievements, { kind: "level-up", level }];
}

// ---------------------------------------------------------------------------------------------
// Resultado da etapa (soma dos payloads guardados no sessionStorage)
// ---------------------------------------------------------------------------------------------

export type StageRunEntry = {
  slug: GameSlug;
  sessionId: string;
  perfect: boolean;
  payload: GameResultPayload;
};

export const STAGE_RUN_KEY_PREFIX = "bt-stage-run:";

export type StageRunSummary = {
  xp: number;
  perfectGames: number;
  streakDays: number;
  goal: { minutesToday: number; goalMinutes: number; reached: boolean } | null;
  dailyCapReached: boolean;
  completed: boolean;
  nextStageId: string | null;
  achievements: NewAchievement[];
  celebrations: Celebration[];
};

export function summarizeStageRun(entries: readonly StageRunEntry[]): StageRunSummary {
  const completedEntries = entries.filter((e) => e.payload.status === "completed");
  const last = completedEntries[completedEntries.length - 1];
  const celebrations = buildCelebrationQueue(completedEntries.map((e) => e.payload));
  return {
    xp: completedEntries.reduce((sum, e) => sum + Math.max(0, e.payload.xpAwarded), 0),
    perfectGames: completedEntries.filter((e) => e.perfect).length,
    streakDays: last?.payload.streak.current ?? 0,
    goal: last ? last.payload.dailyGoal : null,
    dailyCapReached: completedEntries.some((e) => e.payload.dailyCapReached),
    completed: completedEntries.some((e) => e.payload.stage?.completed === true),
    nextStageId:
      [...completedEntries].reverse().find((e) => e.payload.stage?.nextStageId)?.payload.stage
        ?.nextStageId ?? null,
    achievements: celebrations.flatMap((c) =>
      c.kind === "achievement" ? [{ code: c.code, title: c.title }] : [],
    ),
    celebrations,
  };
}

/** Lê com segurança a lista guardada (JSON inválido ou formato estranho → []). */
export function decodeStageRun(raw: string | null): StageRunEntry[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (e): e is StageRunEntry =>
        typeof e === "object" &&
        e !== null &&
        typeof (e as StageRunEntry).sessionId === "string" &&
        typeof (e as StageRunEntry).payload === "object" &&
        (e as StageRunEntry).payload !== null,
    );
  } catch {
    return [];
  }
}

/** Acrescenta uma partida à lista da etapa (substitui a mesma sessão; nova rodada da etapa após concluída zera). */
export function appendStageRun(
  entries: readonly StageRunEntry[],
  entry: StageRunEntry,
): StageRunEntry[] {
  const kept = entries.filter((e) => e.sessionId !== entry.sessionId);
  return [...kept, entry].slice(-12);
}

// ---------------------------------------------------------------------------------------------
// Fila de envios pendentes (localStorage por session_id)
// ---------------------------------------------------------------------------------------------

export type PendingResult = {
  sessionId: string;
  slug: GameSlug;
  stageId: string | null;
  mode: "stage" | "free" | "review";
  payload: CompletionPayload;
  /** epoch ms do início da partida (relógio do aparelho; só para expirar) */
  startedAtMs: number;
  /** epoch ms em que foi guardado */
  savedAtMs: number;
  perfect: boolean;
};

export function pendingKey(sessionId: string): string {
  return `${PENDING_KEY_PREFIX}${sessionId}`;
}

export function encodePending(entry: PendingResult): string {
  return JSON.stringify(entry);
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isInt(n: unknown, min: number, max: number): n is number {
  return typeof n === "number" && Number.isInteger(n) && n >= min && n <= max;
}

/** Entrada guardada válida e ainda não expirada (60 min desde o início), ou null. */
export function decodePending(raw: string | null, nowMs: number): PendingResult | null {
  if (!raw) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof value !== "object" || value === null) return null;
  const e = value as Partial<PendingResult>;
  const p = e.payload as Partial<CompletionPayload> | undefined;
  if (
    typeof e.sessionId !== "string" ||
    !UUID_RE.test(e.sessionId) ||
    typeof e.slug !== "string" ||
    (e.mode !== "stage" && e.mode !== "free" && e.mode !== "review") ||
    typeof e.startedAtMs !== "number" ||
    !p ||
    !isInt(p.items, 1, 50) ||
    !isInt(p.correct, 0, 50) ||
    !isInt(p.wrong, 0, MAX_LIVES) ||
    !Array.isArray(p.wordResults)
  ) {
    return null;
  }
  if (nowMs - e.startedAtMs > PENDING_TTL_MS) return null;
  return {
    sessionId: e.sessionId,
    slug: e.slug as GameSlug,
    stageId: typeof e.stageId === "string" ? e.stageId : null,
    mode: e.mode,
    payload: {
      items: p.items,
      correct: p.correct,
      wrong: p.wrong,
      wordResults: p.wordResults.filter(
        (w): w is { wordId: string; correct: boolean } =>
          typeof w === "object" &&
          w !== null &&
          typeof (w as { wordId?: unknown }).wordId === "string" &&
          typeof (w as { correct?: unknown }).correct === "boolean",
      ),
    },
    startedAtMs: e.startedAtMs,
    savedAtMs: typeof e.savedAtMs === "number" ? e.savedAtMs : e.startedAtMs,
    perfect: e.perfect === true,
  };
}

// ---------------------------------------------------------------------------------------------
// Fala do Bit e anúncios (jogos/README.md › MascotBubble e Acessibilidade)
// ---------------------------------------------------------------------------------------------

export const MASCOT_PHRASES = {
  correct: ["Mandou bem!", "Isso aí!", "Certinho!", "Boa!", "Acertou em cheio!", "Arrasou!"],
  combo: ["Combo de {k}! Segue o ritmo.", "{k} seguidas! Tá voando.", "Sequência quente!"],
  wrong: [
    "Quase! Olha a resposta certa.",
    "Errar faz parte. Bora para a próxima.",
    "Essa era difícil. Você pega na próxima.",
    "Tudo bem, agora você já sabe essa.",
  ],
  lastLife: ["Última vida. Com calma!", "Respira. Você consegue."],
  won: ["Partida concluída!", "Mais palavras na memória!"],
  perfect: ["Perfeita! Nenhum erro."],
  lost: ["Acabaram as vidas desta vez. Tente de novo: agora as palavras já estão mais familiares."],
} as const;

/** Sorteia uma frase sem repetir a anterior (quando há mais de uma). */
export function pickPhrase(phrases: readonly string[], previous: string | null, rng: Rng): string {
  if (phrases.length === 0) return "";
  const pool = phrases.length > 1 ? phrases.filter((p) => p !== previous) : phrases;
  const index = Math.floor(rng() * pool.length) % pool.length;
  return pool[index] ?? pool[0] ?? "";
}

export function fillCombo(text: string, k: number): string {
  return text.replaceAll("{k}", String(k));
}

/** "1 vida" / "{n} vidas" (n inteiro ≥ 0). Fonte única para os anúncios do motor e dos tabuleiros. */
export function livesText(lives: number): string {
  const n = Math.max(0, Math.floor(lives));
  return n === 1 ? "1 vida" : `${n} vidas`;
}

export function correctAnnouncement(en: string, pt: string): string {
  return `Certo! ${en}, ${pt}.`;
}

export function wrongAnnouncement(answer: string, lives: number): string {
  return `Errado. A resposta certa é ${answer}. Você tem ${livesText(lives)}.`;
}

/**
 * Agenda de anúncios: devolve em quantos ms o próximo anúncio pode sair (≥ 1 s depois do último).
 * O último pedido vence: o motor guarda só o texto mais recente enquanto espera.
 */
export function announceDelayMs(lastAnnouncedAtMs: number | null, nowMs: number): number {
  if (lastAnnouncedAtMs === null) return 0;
  return Math.max(0, lastAnnouncedAtMs + ANNOUNCE_INTERVAL_MS - nowMs);
}
