import "server-only";

import { createClient } from "@/lib/supabase/server";

import {
  AUDIT_PAGE_SIZE,
  auditCursorFilter,
  auditPeriodRange,
  type AuditCursor,
  type AuditFilters,
} from "../audit-query";
import { AUDIT_TARGET_GROUPS } from "../labels";
import { loadProfileNames, type ProfileName, type Supabase } from "./shared";

export type AuditEntry = {
  id: number;
  createdAt: string;
  action: string;
  targetType: string;
  targetId: string | null;
  details: Record<string, unknown>;
  actorId: string | null;
  actor: ProfileName | null;
  /** Nome curto do alvo, quando ainda existe. */
  targetName: string | null;
  /** Link interno para o alvo, quando ainda existe. */
  targetHref: string | null;
};

export type AuditPage = { entries: AuditEntry[]; total: number; next: AuditCursor | null };

function asDetails(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

async function resolveTargets(
  supabase: Supabase,
  rows: readonly { target_type: string; target_id: string | null }[],
): Promise<Map<string, { name: string; href: string | null }>> {
  const byType = new Map<string, Set<string>>();
  for (const row of rows) {
    if (!row.target_id) continue;
    byType.set(row.target_type, (byType.get(row.target_type) ?? new Set()).add(row.target_id));
  }
  const result = new Map<string, { name: string; href: string | null }>();
  const ids = (type: string) =>
    [...(byType.get(type) ?? [])].filter((id) => /^[0-9a-f-]{36}$/i.test(id));

  const users = ids("user");
  if (users.length) {
    const names = await loadProfileNames(supabase, users);
    for (const [id, p] of names)
      result.set(`user:${id}`, { name: p.displayName, href: `/admin/pessoas/${id}` });
  }
  const classIds = ids("class");
  if (classIds.length) {
    const { data } = await supabase.from("classes").select("id, name").in("id", classIds);
    for (const c of data ?? [])
      result.set(`class:${c.id}`, { name: c.name, href: `/admin/turmas/${c.id}` });
  }
  const wordIds = ids("words");
  if (wordIds.length) {
    const { data } = await supabase.from("words").select("id, en").in("id", wordIds);
    for (const w of data ?? [])
      result.set(`words:${w.id}`, { name: w.en, href: `/admin/conteudo/palavra/${w.id}` });
  }
  const stageIds = ids("stages");
  if (stageIds.length) {
    const { data } = await supabase.from("stages").select("id, title, level_id").in("id", stageIds);
    for (const s of data ?? [])
      result.set(`stages:${s.id}`, {
        name: s.title,
        href: `/admin/conteudo?nivel=${s.level_id}&etapa=${s.id}`,
      });
  }
  const levelIds = ids("levels");
  if (levelIds.length) {
    const { data } = await supabase.from("levels").select("id, title").in("id", levelIds);
    for (const l of data ?? [])
      result.set(`levels:${l.id}`, { name: l.title, href: `/admin/conteudo?nivel=${l.id}` });
  }
  const sentenceIds = ids("sentences");
  if (sentenceIds.length) {
    const { data } = await supabase
      .from("sentences")
      .select("id, en, stage_id")
      .in("id", sentenceIds);
    for (const s of data ?? [])
      result.set(`sentences:${s.id}`, { name: s.en.slice(0, 40), href: null });
  }
  const reportIds = ids("report");
  if (reportIds.length) {
    const { data } = await supabase.from("reports").select("id").in("id", reportIds);
    for (const r of data ?? [])
      result.set(`report:${r.id}`, { name: "Denúncia", href: `/admin/moderacao/${r.id}` });
  }
  const contentReportIds = ids("content_report");
  if (contentReportIds.length) {
    const { data } = await supabase.from("content_reports").select("id").in("id", contentReportIds);
    for (const r of data ?? [])
      result.set(`content_report:${r.id}`, {
        name: "Erro reportado",
        href: "/admin/conteudo/erros",
      });
  }
  result.set("settings:1", { name: "Configurações do app", href: "/admin/configuracoes" });
  return result;
}

/** Página da auditoria: `created_at desc, id desc`, 25 por vez, cursor opaco (contrato §4). */
export async function listAudit(filters: AuditFilters): Promise<AuditPage | null> {
  const supabase = await createClient();
  const range = auditPeriodRange(filters);

  const build = (columns: string, head: boolean) => {
    let query = supabase
      .from("audit_log")
      .select(columns, head ? { count: "exact", head: true } : undefined);
    if (range.since) query = query.gte("created_at", range.since);
    if (range.until) query = query.lt("created_at", range.until);
    if (filters.action) query = query.eq("action", filters.action);
    if (filters.actorId) query = query.eq("actor_id", filters.actorId);
    if (filters.target)
      query = query.in("target_type", [...AUDIT_TARGET_GROUPS[filters.target].types]);
    if (filters.targetId) query = query.eq("target_id", filters.targetId);
    return query;
  };

  let pageQuery = build("id, created_at, action, target_type, target_id, details, actor_id", false);
  if (filters.cursor) pageQuery = pageQuery.or(auditCursorFilter(filters.cursor));
  const [page, count] = await Promise.all([
    pageQuery
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(AUDIT_PAGE_SIZE + 1),
    build("id", true),
  ]);
  if (page.error) return null;

  const rows = (page.data ?? []) as unknown as {
    id: number;
    created_at: string;
    action: string;
    target_type: string;
    target_id: string | null;
    details: unknown;
    actor_id: string | null;
  }[];
  const visible = rows.slice(0, AUDIT_PAGE_SIZE);
  const [actors, targets] = await Promise.all([
    loadProfileNames(
      supabase,
      visible.map((r) => r.actor_id),
    ),
    resolveTargets(supabase, visible),
  ]);
  const last = visible.at(-1);
  return {
    entries: visible.map((row) => {
      const target = row.target_id ? targets.get(`${row.target_type}:${row.target_id}`) : undefined;
      return {
        id: row.id,
        createdAt: row.created_at,
        action: row.action,
        targetType: row.target_type,
        targetId: row.target_id,
        details: asDetails(row.details),
        actorId: row.actor_id,
        actor: row.actor_id ? (actors.get(row.actor_id) ?? null) : null,
        targetName: target?.name ?? null,
        targetHref: target?.href ?? null,
      };
    }),
    total: count.count ?? visible.length,
    next:
      rows.length > AUDIT_PAGE_SIZE && last ? { createdAt: last.created_at, id: last.id } : null,
  };
}

/** Admins para o filtro "Admin". */
export async function listAdminOptions(): Promise<{ id: string; name: string }[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, display_name")
    .eq("role", "admin")
    .order("display_name");
  return (data ?? []).map((row) => ({ id: row.id, name: row.display_name }));
}
