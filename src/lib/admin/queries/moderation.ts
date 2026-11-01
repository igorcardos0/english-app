import "server-only";

import { createClient } from "@/lib/supabase/server";

import { ROOM_KIND_LABELS } from "../labels";
import { loadProfileNames, type ProfileName, type Supabase } from "./shared";

export type ReportRow = {
  id: string;
  reason: string;
  details: string | null;
  messageId: string | null;
  reportedUserId: string | null;
  snapshot: string | null;
  status: "open" | "resolved" | "dismissed";
  createdAt: string;
  resolvedAt: string | null;
  resolvedBy: string | null;
  resolutionNote: string | null;
};

export type ReportGroup = {
  /** Id da denúncia mais antiga do grupo (rota `/admin/moderacao/[id]`). */
  leadId: string;
  kind: "message" | "person";
  reportIds: string[];
  count: number;
  topReason: string;
  topDetails: string | null;
  firstAt: string;
  snapshot: string | null;
  authorId: string | null;
  authorName: string | null;
  roomLabel: string | null;
  status: "open" | "resolved" | "dismissed";
  resolvedAt: string | null;
  resolvedByName: string | null;
};

type RawReport = {
  id: string;
  reason: string;
  details: string | null;
  message_id: string | null;
  reported_user_id: string | null;
  message_snapshot: string | null;
  status: "open" | "resolved" | "dismissed";
  created_at: string;
  resolved_at: string | null;
  resolved_by: string | null;
  resolution_note: string | null;
};

const REPORT_COLUMNS =
  "id, reason, details, message_id, reported_user_id, message_snapshot, status, created_at, resolved_at, resolved_by, resolution_note";

function toReport(row: RawReport): ReportRow {
  return {
    id: row.id,
    reason: row.reason,
    details: row.details,
    messageId: row.message_id,
    reportedUserId: row.reported_user_id,
    snapshot: row.message_snapshot,
    status: row.status,
    createdAt: row.created_at,
    resolvedAt: row.resolved_at,
    resolvedBy: row.resolved_by,
    resolutionNote: row.resolution_note,
  };
}

/** Chave do alvo: a mesma mensagem (ou a mesma pessoa) vira uma linha só (moderacao.md › Agrupamento). */
export function reportGroupKey(
  report: Pick<ReportRow, "id" | "messageId" | "reportedUserId" | "snapshot">,
): string {
  if (report.messageId) return `m:${report.messageId}`;
  if (report.snapshot === null && report.reportedUserId) return `u:${report.reportedUserId}`;
  return `r:${report.id}`;
}

function mostCited(reports: readonly ReportRow[]): ReportRow {
  const counts = new Map<string, number>();
  for (const report of reports) counts.set(report.reason, (counts.get(report.reason) ?? 0) + 1);
  let best = reports[0] as ReportRow;
  for (const report of reports) {
    if ((counts.get(report.reason) ?? 0) > (counts.get(best.reason) ?? 0)) best = report;
  }
  return best;
}

async function roomLabels(
  supabase: Supabase,
  roomIds: readonly string[],
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  if (roomIds.length === 0) return map;
  const { data: rooms } = await supabase
    .from("chat_rooms")
    .select("id, kind, class_id")
    .in("id", [...roomIds]);
  const classIds = [
    ...new Set((rooms ?? []).map((r) => r.class_id).filter((v): v is string => !!v)),
  ];
  const { data: classes } = classIds.length
    ? await supabase.from("classes").select("id, name").in("id", classIds)
    : { data: [] as { id: string; name: string }[] };
  const classNames = new Map((classes ?? []).map((c) => [c.id, c.name]));
  for (const room of rooms ?? []) {
    map.set(
      room.id,
      room.kind === "class"
        ? (classNames.get(room.class_id ?? "") ?? "Turma")
        : (ROOM_KIND_LABELS[room.kind] ?? room.kind),
    );
  }
  return map;
}

/** Fila: abertas (mais antigas primeiro) ou resolvidas (mais recentes primeiro), agrupadas por alvo. */
export async function listReportGroups(scope: "open" | "closed"): Promise<ReportGroup[] | null> {
  const supabase = await createClient();
  let query = supabase
    .from("reports")
    .select(REPORT_COLUMNS)
    .order("created_at", { ascending: scope === "open" })
    .limit(500);
  query =
    scope === "open" ? query.eq("status", "open") : query.in("status", ["resolved", "dismissed"]);
  const { data, error } = await query;
  if (error) return null;
  const reports = (data ?? []).map(toReport);

  const groups = new Map<string, ReportRow[]>();
  for (const report of reports) {
    const key = reportGroupKey(report);
    groups.set(key, [...(groups.get(key) ?? []), report]);
  }

  const messageIds = [...new Set(reports.map((r) => r.messageId).filter((v): v is string => !!v))];
  const { data: messages } = messageIds.length
    ? await supabase.from("messages").select("id, sender_id, room_id").in("id", messageIds)
    : { data: [] as { id: string; sender_id: string | null; room_id: string }[] };
  const messageById = new Map((messages ?? []).map((m) => [m.id, m]));
  const rooms = await roomLabels(supabase, [...new Set((messages ?? []).map((m) => m.room_id))]);
  const authors = (messages ?? []).map((m) => m.sender_id);
  const names = await loadProfileNames(supabase, [
    ...authors,
    ...reports.map((r) => r.reportedUserId),
    ...reports.map((r) => r.resolvedBy),
  ]);

  return [...groups.values()].map((items) => {
    const lead = items.reduce((a, b) => (a.createdAt <= b.createdAt ? a : b));
    const top = mostCited(items);
    const message = lead.messageId ? messageById.get(lead.messageId) : undefined;
    const authorId = message ? message.sender_id : lead.reportedUserId;
    const last = items.reduce((a, b) => ((a.resolvedAt ?? "") >= (b.resolvedAt ?? "") ? a : b));
    return {
      leadId: lead.id,
      kind: lead.snapshot !== null ? "message" : "person",
      reportIds: items.map((r) => r.id),
      count: items.length,
      topReason: top.reason,
      topDetails: top.details,
      firstAt: lead.createdAt,
      snapshot: lead.snapshot,
      authorId: authorId ?? null,
      authorName: authorId ? (names.get(authorId)?.displayName ?? null) : null,
      roomLabel: message ? (rooms.get(message.room_id) ?? null) : null,
      status: last.status,
      resolvedAt: last.resolvedAt,
      resolvedByName: last.resolvedBy ? (names.get(last.resolvedBy)?.displayName ?? null) : null,
    } satisfies ReportGroup;
  });
}

export type ContextMessage = {
  id: string;
  body: string;
  createdAt: string;
  deleted: boolean;
  senderId: string | null;
  senderName: string | null;
  senderAvatar: string | null;
  reported: boolean;
};

export type ReportDetail = {
  kind: "message" | "person";
  reports: ReportRow[];
  openIds: string[];
  closedIds: string[];
  message: { id: string; deleted: boolean; roomLabel: string | null } | null;
  snapshot: string | null;
  context: ContextMessage[];
  author: (ProfileName & { suspendedUntil: string | null; banned: boolean }) | null;
  authorId: string | null;
  history: { suspensions: number; bans: number; reports: number };
  resolvedByName: string | null;
  nextOpenId: string | null;
};

export async function getReportDetail(reportId: string): Promise<ReportDetail | null | "error"> {
  const supabase = await createClient();
  const { data: leadRaw, error } = await supabase
    .from("reports")
    .select(REPORT_COLUMNS)
    .eq("id", reportId)
    .maybeSingle();
  if (error) return "error";
  if (!leadRaw) return null;
  const lead = toReport(leadRaw);
  const key = reportGroupKey(lead);

  let groupQuery = supabase.from("reports").select(REPORT_COLUMNS).order("created_at");
  if (key.startsWith("m:")) groupQuery = groupQuery.eq("message_id", lead.messageId as string);
  else if (key.startsWith("u:"))
    groupQuery = groupQuery
      .eq("reported_user_id", lead.reportedUserId as string)
      .is("message_snapshot", null);
  else groupQuery = groupQuery.eq("id", lead.id);
  const { data: groupRaw, error: groupError } = await groupQuery;
  if (groupError) return "error";
  const reports = (groupRaw ?? []).map(toReport);

  let message: ReportDetail["message"] = null;
  let context: ContextMessage[] = [];
  let authorId: string | null = lead.reportedUserId;

  if (lead.messageId) {
    const { data: target } = await supabase
      .from("messages")
      .select("id, body, created_at, deleted_at, sender_id, room_id")
      .eq("id", lead.messageId)
      .maybeSingle();
    if (target) {
      authorId = target.sender_id;
      const [before, after, labels] = await Promise.all([
        supabase
          .from("messages")
          .select("id, body, created_at, deleted_at, sender_id")
          .eq("room_id", target.room_id)
          .lt("created_at", target.created_at)
          .order("created_at", { ascending: false })
          .limit(5),
        supabase
          .from("messages")
          .select("id, body, created_at, deleted_at, sender_id")
          .eq("room_id", target.room_id)
          .gt("created_at", target.created_at)
          .order("created_at", { ascending: true })
          .limit(5),
        roomLabels(supabase, [target.room_id]),
      ]);
      const rows = [...(before.data ?? []).reverse(), target, ...(after.data ?? [])];
      const names = await loadProfileNames(
        supabase,
        rows.map((r) => r.sender_id),
      );
      context = rows.map((row) => ({
        id: row.id,
        body: row.body,
        createdAt: row.created_at,
        deleted: row.deleted_at !== null,
        senderId: row.sender_id,
        senderName: row.sender_id ? (names.get(row.sender_id)?.displayName ?? null) : null,
        senderAvatar: row.sender_id ? (names.get(row.sender_id)?.avatarKey ?? null) : null,
        reported: row.id === target.id,
      }));
      message = {
        id: target.id,
        deleted: target.deleted_at !== null,
        roomLabel: labels.get(target.room_id) ?? null,
      };
    }
  } else if (lead.reportedUserId) {
    // Denúncia de pessoa: últimas 20 mensagens públicas (Geral/Turma). DMs nunca aparecem aqui.
    const { data: rooms } = await supabase
      .from("chat_rooms")
      .select("id")
      .in("kind", ["general", "class"]);
    const roomIds = (rooms ?? []).map((r) => r.id);
    if (roomIds.length) {
      const { data: rows } = await supabase
        .from("messages")
        .select("id, body, created_at, deleted_at, sender_id")
        .eq("sender_id", lead.reportedUserId)
        .in("room_id", roomIds)
        .order("created_at", { ascending: false })
        .limit(20);
      const names = await loadProfileNames(supabase, [lead.reportedUserId]);
      const profile = names.get(lead.reportedUserId);
      context = (rows ?? []).reverse().map((row) => ({
        id: row.id,
        body: row.body,
        createdAt: row.created_at,
        deleted: row.deleted_at !== null,
        senderId: row.sender_id,
        senderName: profile?.displayName ?? null,
        senderAvatar: profile?.avatarKey ?? null,
        reported: false,
      }));
    }
  }

  let author: ReportDetail["author"] = null;
  const history = { suspensions: 0, bans: 0, reports: 0 };
  if (authorId) {
    const [names, profile, bans, againstPerson, againstMessages] = await Promise.all([
      loadProfileNames(supabase, [authorId]),
      supabase.from("profiles").select("suspended_until").eq("id", authorId).maybeSingle(),
      supabase.from("bans").select("kind, revoked_at, expires_at").eq("user_id", authorId),
      supabase
        .from("reports")
        .select("id", { count: "exact", head: true })
        .eq("reported_user_id", authorId),
      supabase
        .from("reports")
        .select("id, messages!inner(sender_id)", { count: "exact", head: true })
        .eq("messages.sender_id", authorId),
    ]);
    const name = names.get(authorId);
    const banRows = bans.data ?? [];
    history.suspensions = banRows.filter((b) => b.kind === "suspension").length;
    history.bans = banRows.filter((b) => b.kind === "ban").length;
    history.reports = (againstPerson.count ?? 0) + (againstMessages.count ?? 0);
    if (name) {
      const suspendedUntil = profile.data?.suspended_until ?? null;
      author = {
        ...name,
        suspendedUntil:
          suspendedUntil && Date.parse(suspendedUntil) > Date.now() ? suspendedUntil : null,
        banned: banRows.some((b) => b.kind === "ban" && b.revoked_at === null),
      };
    }
  }

  const closed = reports.filter((r) => r.status !== "open");
  const lastClosed = closed.reduce<ReportRow | null>(
    (acc, r) => (!acc || (r.resolvedAt ?? "") > (acc.resolvedAt ?? "") ? r : acc),
    null,
  );
  const resolverNames = lastClosed?.resolvedBy
    ? await loadProfileNames(supabase, [lastClosed.resolvedBy])
    : null;

  // Próxima denúncia aberta de outro alvo (fluxo de fila).
  const { data: nextRows } = await supabase
    .from("reports")
    .select("id, message_id, reported_user_id, message_snapshot")
    .eq("status", "open")
    .order("created_at")
    .limit(50);
  const next = (nextRows ?? []).find(
    (row) =>
      reportGroupKey({
        id: row.id,
        messageId: row.message_id,
        reportedUserId: row.reported_user_id,
        snapshot: row.message_snapshot,
      }) !== key,
  );

  return {
    kind: lead.snapshot !== null ? "message" : "person",
    reports,
    openIds: reports.filter((r) => r.status === "open").map((r) => r.id),
    closedIds: closed.map((r) => r.id),
    message,
    snapshot: lead.snapshot,
    context,
    author,
    authorId,
    history,
    resolvedByName: lastClosed?.resolvedBy
      ? (resolverNames?.get(lastClosed.resolvedBy)?.displayName ?? null)
      : null,
    nextOpenId: next?.id ?? null,
  };
}

export type XpAnomaly = {
  userId: string;
  displayName: string;
  reason: string;
  daysAtCap: number;
  completedGames: number;
  medianTimeRatio: number | null;
};

/** Anomalias de XP dos últimos 30 dias (`admin_list_xp_anomalies(30)`), como contexto da Moderação. */
export async function listXpAnomalies(): Promise<XpAnomaly[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_list_xp_anomalies", { p_days: 30 });
  if (error) return null;
  return (data ?? []).map((row) => ({
    userId: row.user_id,
    displayName: row.display_name,
    reason: row.reason,
    daysAtCap: row.days_at_cap,
    completedGames: row.completed_games,
    medianTimeRatio: row.median_time_ratio ?? null,
  }));
}
