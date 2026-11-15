import "server-only";

import { createClient } from "@/lib/supabase/server";

import { currentWeekBounds } from "../format";
import { loadXpByUser } from "./shared";

export type AdminClassRow = {
  id: string;
  name: string;
  emblemSymbol: string;
  emblemColor: string;
  inviteCode: string;
  members: number;
  weekXp: number;
};

/** Turmas com código e membros (`admin_list_classes`) + XP da semana (`get_ranking` classes/week/sum). */
export async function listAdminClasses(): Promise<AdminClassRow[] | null> {
  const supabase = await createClient();
  const [classes, ranking] = await Promise.all([
    supabase.rpc("admin_list_classes"),
    supabase.rpc("get_ranking", {
      p_scope: "classes",
      p_period: "week",
      p_mode: "sum",
      p_limit: 100,
      p_my_class_only: false,
    }),
  ]);
  if (classes.error) return null;
  const xp = new Map((ranking.data ?? []).map((row) => [row.entity_id, Number(row.xp) || 0]));
  return (classes.data ?? [])
    .map((row) => ({
      id: row.id,
      name: row.name,
      emblemSymbol: row.emblem_symbol,
      emblemColor: row.emblem_color,
      inviteCode: row.invite_code,
      members: row.members,
      weekXp: xp.get(row.id) ?? 0,
    }))
    .sort((a, b) => b.weekXp - a.weekXp || a.name.localeCompare(b.name, "pt-BR"));
}

export type ClassMember = {
  id: string;
  displayName: string;
  avatarKey: string;
  weekXp: number;
  stage: { level: number; stage: number } | null;
};

export type ClassDetail = {
  klass: AdminClassRow;
  members: ClassMember[];
  weekRank: number | null;
  seasonRank: number | null;
};

async function rankOf(
  supabase: Awaited<ReturnType<typeof createClient>>,
  period: "week" | "season",
  classId: string,
): Promise<number | null> {
  const { data } = await supabase.rpc("get_ranking", {
    p_scope: "classes",
    p_period: period,
    p_mode: "sum",
    p_limit: 100,
    p_my_class_only: false,
  });
  // `is_me` marca a própria linha da turma do chamador; a linha extra fora do ranking vem com `rank` nulo.
  const row = (data ?? []).find((entry) => entry.entity_id === classId && entry.rank !== null);
  return row?.rank ?? null;
}

export async function getClassDetail(classId: string): Promise<ClassDetail | null | "error"> {
  const classes = await listAdminClasses();
  if (!classes) return "error";
  const klass = classes.find((row) => row.id === classId);
  if (!klass) return null;

  const supabase = await createClient();
  const { data: memberRows, error } = await supabase
    .from("class_members")
    .select("user_id")
    .eq("class_id", classId);
  if (error) return "error";
  const ids = (memberRows ?? []).map((row) => row.user_id);
  const week = currentWeekBounds();

  const [profiles, xp, progress, weekRank, seasonRank] = await Promise.all([
    ids.length
      ? supabase.from("profiles").select("id, display_name, avatar_key").in("id", ids)
      : Promise.resolve({ data: [] as { id: string; display_name: string; avatar_key: string }[] }),
    loadXpByUser(supabase, ids, week.start, week.end),
    ids.length
      ? supabase
          .from("stage_progress")
          .select("user_id, stage_id, updated_at")
          .in("user_id", ids)
          .order("updated_at", { ascending: false })
      : Promise.resolve({
          data: [] as { user_id: string; stage_id: string; updated_at: string }[],
        }),
    rankOf(supabase, "week", classId),
    rankOf(supabase, "season", classId),
  ]);

  const latestStage = new Map<string, string>();
  for (const row of progress.data ?? []) {
    if (!latestStage.has(row.user_id)) latestStage.set(row.user_id, row.stage_id);
  }
  const stageIds = [...new Set(latestStage.values())];
  const stagePositions = new Map<string, { level: number; stage: number }>();
  if (stageIds.length) {
    const { data: stages } = await supabase
      .from("stages")
      .select("id, position, levels(position)")
      .in("id", stageIds);
    for (const stage of stages ?? []) {
      const level = Array.isArray(stage.levels) ? stage.levels[0] : stage.levels;
      if (level) stagePositions.set(stage.id, { level: level.position, stage: stage.position });
    }
  }

  const members = (profiles.data ?? [])
    .map((profile) => {
      const stageId = latestStage.get(profile.id);
      return {
        id: profile.id,
        displayName: profile.display_name,
        avatarKey: profile.avatar_key,
        weekXp: xp.get(profile.id) ?? 0,
        stage: stageId ? (stagePositions.get(stageId) ?? null) : null,
      };
    })
    .sort((a, b) => b.weekXp - a.weekXp || a.displayName.localeCompare(b.displayName, "pt-BR"));

  return { klass, members, weekRank, seasonRank };
}
