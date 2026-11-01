"use server";

import { handleAccountBanned, isAccountBanned } from "@/lib/auth/banned";
import { requireUser } from "@/lib/auth/dal";
import { dbErrorCode, translateDbError } from "@/lib/errors";
import { REPORT_MESSAGES, reportContentSchema, toDbReport } from "@/lib/games/report-schema";
import { createClient } from "@/lib/supabase/server";

export type ReportContentResult = { ok: true } | { ok: false; message: string };

/** Erros de `report_content` com mensagem própria (erros.md §2); o resto vira a mensagem da spec. */
const TRANSLATED_CODES = new Set(["REPORT_RATE_LIMITED", "NOT_FOUND", "INVALID_ARGUMENT"]);

/**
 * Reporta erro de conteúdo (RF-25) → RPC `report_content`. `requireUser()` → Zod `.strict()` → RPC.
 * Devolve só `{ ok }` ou mensagem traduzida (nunca `error.message` cru). Conta banida → `handleAccountBanned()`.
 */
export async function reportContentAction(input: unknown): Promise<ReportContentResult> {
  await requireUser();

  const parsed = reportContentSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? REPORT_MESSAGES.failed };
  }

  const { wordId, sentenceId, stageId, gameCode, reason, details } = parsed.data;
  const db = toDbReport(reason, details);

  let banned = false;
  try {
    const supabase = await createClient();
    // Os tipos gerados marcam os uuids como `string`; o RPC aceita null em cada alvo (≥ 1 preenchido).
    const { error } = await supabase.rpc("report_content", {
      p_word_id: wordId as string,
      p_sentence_id: sentenceId as string,
      p_stage_id: stageId as string,
      p_game_type: gameCode as string,
      p_reason: db.reason,
      ...(db.details !== null ? { p_details: db.details } : {}),
    });
    if (error) {
      banned = isAccountBanned(error);
      if (!banned) {
        const code = dbErrorCode(error);
        return {
          ok: false,
          message:
            code && TRANSLATED_CODES.has(code) ? translateDbError(error) : REPORT_MESSAGES.failed,
        };
      }
    }
  } catch {
    return { ok: false, message: REPORT_MESSAGES.failed };
  }
  // Fora do try: `handleAccountBanned()` termina com `redirect()`, que lança para o Next.
  if (banned) await handleAccountBanned();

  return { ok: true };
}
