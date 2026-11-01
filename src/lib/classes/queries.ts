import "server-only";

import { cache } from "react";

import { requireUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

export type MyClass = {
  id: string;
  name: string;
  emblemSymbol: string;
  emblemColor: string;
};

export type MyClassResult = { ok: true; group: MyClass | null } | { ok: false };

/**
 * Turma do aluno (RLS: a própria linha de `class_members` e a própria turma). Lista as colunas de `classes`
 * — nunca `invite_code` (sem privilégio de coluna para `authenticated`; `select=*` falha com 42501).
 * Memorizado por requisição. `{ ok: true, group: null }` = sem turma.
 */
export const getMyClass = cache(async (): Promise<MyClassResult> => {
  const user = await requireUser();
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("class_members")
      .select("class_id, classes(id, name, emblem_symbol, emblem_color)")
      .eq("user_id", user.id)
      .maybeSingle();
    if (error) return { ok: false };
    const row = data?.classes;
    const group = Array.isArray(row) ? row[0] : row;
    if (!data || !group) return { ok: true, group: null };
    return {
      ok: true,
      group: {
        id: group.id,
        name: group.name,
        emblemSymbol: group.emblem_symbol,
        emblemColor: group.emblem_color,
      },
    };
  } catch {
    return { ok: false };
  }
});

/** Membros da turma visíveis ao aluno (colegas: RLS de `class_members`). Até 100 ids; erro = `null`. */
export const getClassmateIds = cache(async (classId: string): Promise<string[] | null> => {
  await requireUser();
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("class_members")
      .select("user_id")
      .eq("class_id", classId)
      .order("joined_at", { ascending: true })
      .limit(100);
    if (error || !data) return null;
    return data.map((row) => row.user_id);
  } catch {
    return null;
  }
});

export type PublicProfile = { id: string; name: string; avatarKey: string };

/** `get_public_profiles` (nome + avatar de até 100 perfis). Ids inexistentes são omitidos. Erro = `[]`. */
export async function getPublicProfiles(ids: readonly string[]): Promise<PublicProfile[]> {
  if (ids.length === 0) return [];
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("get_public_profiles", {
      p_ids: ids.slice(0, 100),
    });
    if (error || !Array.isArray(data)) return [];
    return data.map((row) => ({ id: row.id, name: row.display_name, avatarKey: row.avatar_key }));
  } catch {
    return [];
  }
}
