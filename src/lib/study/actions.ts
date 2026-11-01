"use server";

import { handleAccountBanned, isAccountBanned } from "@/lib/auth/banned";
import { requireUser } from "@/lib/auth/dal";
import { dbErrorCode, GENERIC_ERROR_MESSAGE, translateDbError } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

import {
  completeGameSessionSchema,
  parseCompletionResult,
  startGameSessionSchema,
} from "./normalize";
import type { CompleteGameSessionResult, StartGameSessionResult } from "./types";

const START_FAILED = "Não deu para começar a partida.";
const SAVE_FAILED = "Não deu para salvar sua partida.";

/** Erros definitivos do envio: a sessão não aceita mais este resultado (descartar, sem reenvio). */
const FINAL_COMPLETE_CODES = new Set([
  "SESSION_ALREADY_CLOSED",
  "SESSION_NOT_FOUND",
  "INVALID_ARGUMENT",
]);

/**
 * Abre a partida (`start_game_session`) com o relógio do servidor. Entrada validada (uuid, código do jogo, modo;
 * revisão sem etapa). Devolve só ids e o `started_at`, ou o código + mensagem traduzida (nunca o erro cru).
 */
export async function startGameSessionAction(input: unknown): Promise<StartGameSessionResult> {
  await requireUser();
  const parsed = startGameSessionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "INVALID_ARGUMENT", message: START_FAILED };
  const { stageId, gameCode, mode } = parsed.data;

  let banned = false;
  let result: StartGameSessionResult;
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("start_game_session", {
      // revisão: p_stage_id nulo (o tipo gerado não marca o argumento como anulável)
      p_stage_id: stageId as string,
      p_game_type: gameCode,
      p_mode: mode,
    });
    if (isAccountBanned(error)) {
      banned = true;
      result = { ok: false, code: "ACCOUNT_BANNED", message: translateDbError(error) };
    } else if (error) {
      result = { ok: false, code: dbErrorCode(error) ?? "ERROR", message: translateDbError(error) };
    } else {
      const row = (data ?? {}) as { session_id?: unknown; started_at?: unknown };
      result =
        typeof row.session_id === "string" && typeof row.started_at === "string"
          ? { ok: true, sessionId: row.session_id, startedAt: row.started_at }
          : { ok: false, code: "ERROR", message: START_FAILED };
    }
  } catch {
    result = { ok: false, code: "NETWORK", message: START_FAILED };
  }
  if (banned) await handleAccountBanned();
  return result;
}

/**
 * Encerra a partida (`complete_game_session`). `word_results` vai exatamente como `{word_id, correct}` (≤ 50).
 * - servidor respondeu (completed/failed/rejected) → `ok: true` com o payload tipado;
 * - sessão já encerrada/inexistente ou entrada inválida → `ok: false, retryable: false` (descartar);
 * - falha transitória → `ok: false, retryable: true` (o cliente guarda e reenvia).
 */
export async function completeGameSessionAction(
  input: unknown,
): Promise<CompleteGameSessionResult> {
  await requireUser();
  const parsed = completeGameSessionSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, code: "INVALID_ARGUMENT", message: SAVE_FAILED, retryable: false };
  }
  const { sessionId, items, correct, wrong, wordResults } = parsed.data;

  let banned = false;
  let result: CompleteGameSessionResult;
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("complete_game_session", {
      p_session_id: sessionId,
      p_items: items,
      p_correct: correct,
      p_wrong: wrong,
      p_word_results: wordResults.map((w) => ({ word_id: w.wordId, correct: w.correct })),
    });
    if (isAccountBanned(error)) {
      banned = true;
      result = {
        ok: false,
        code: "ACCOUNT_BANNED",
        message: translateDbError(error),
        retryable: false,
      };
    } else if (error) {
      const code = dbErrorCode(error) ?? "ERROR";
      result = {
        ok: false,
        code,
        message: translateDbError(error),
        retryable: !FINAL_COMPLETE_CODES.has(code),
      };
    } else {
      const payload = parseCompletionResult(data);
      result = payload
        ? { ok: true, result: payload }
        : { ok: false, code: "ERROR", message: GENERIC_ERROR_MESSAGE, retryable: false };
    }
  } catch {
    result = { ok: false, code: "NETWORK", message: SAVE_FAILED, retryable: true };
  }
  if (banned) await handleAccountBanned();
  return result;
}
