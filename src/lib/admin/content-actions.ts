"use server";

import { requireAdmin } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/types";

import {
  failFromDb,
  failFromZod,
  revalidateAdmin,
  UNEXPECTED_FAILURE,
  type AdminActionResult,
} from "./action-core";
import { resolveContentReportsSchema, setPublishedSchema, updateWordSchema } from "./schemas";

/**
 * (Des)publicar nível/etapa/palavra/frase (`admin_set_published`; auditado pelo trigger `content_audit`). Motivo
 * opcional → `p_reason` (vai para `details.reason`).
 */
export async function setPublishedAction(input: unknown): Promise<AdminActionResult> {
  await requireAdmin();
  const parsed = setPublishedSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  const { entity, id, published, reason } = parsed.data;
  try {
    const supabase = await createClient();
    const { error } = await supabase.rpc("admin_set_published", {
      p_entity: entity,
      p_id: id,
      p_published: published,
      ...(reason ? { p_reason: reason } : {}),
    });
    if (error) return failFromDb(error);
  } catch {
    return UNEXPECTED_FAILURE;
  }
  revalidateAdmin();
  return { ok: true, data: null };
}

/**
 * Editar palavra: escrita direta em `words` (RLS: só admin; auditada pelo trigger `content_audit` como
 * `words.update` com o diff). Zod com os limites das CHECKs de `20261029120200_content.sql`.
 */
export async function updateWordAction(input: unknown): Promise<AdminActionResult> {
  await requireAdmin();
  const parsed = updateWordSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  const w = parsed.data;
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("words")
      .update({
        en: w.en,
        pt: w.pt,
        part_of_speech: w.partOfSpeech as Database["public"]["Enums"]["part_of_speech"],
        emoji: w.emoji,
        example_en: w.exampleEn,
        example_pt: w.examplePt,
        distractors_en: [...w.distractorsEn],
        distractors_pt: [...w.distractorsPt],
        crossword_clue: w.crosswordClue,
      })
      .eq("id", w.wordId)
      .select("id");
    if (error) return failFromDb(error);
    if (!data || data.length === 0) {
      return { ok: false, message: "Não encontramos esta palavra.", code: "NOT_FOUND" };
    }
  } catch {
    return UNEXPECTED_FAILURE;
  }
  revalidateAdmin();
  return { ok: true, data: null };
}

/** Resolver / descartar / reabrir um grupo de erros reportados (`admin_resolve_content_report` com nota). */
export async function resolveContentReportsAction(
  input: unknown,
): Promise<AdminActionResult<{ updated: number }>> {
  await requireAdmin();
  const parsed = resolveContentReportsSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  const { ids, status, note } = parsed.data;
  let updated = 0;
  try {
    const supabase = await createClient();
    for (const id of ids) {
      const { error } = await supabase.rpc("admin_resolve_content_report", {
        p_id: id,
        p_status: status,
        p_note: note,
      });
      if (error) {
        if (updated > 0) revalidateAdmin();
        return failFromDb(error);
      }
      updated += 1;
    }
  } catch {
    return UNEXPECTED_FAILURE;
  }
  revalidateAdmin();
  return { ok: true, data: { updated } };
}
