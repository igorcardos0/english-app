import "server-only";

import { createClient } from "@/lib/supabase/server";

export type AdminCounters = {
  students: number | null;
  classes: number | null;
  openContentReports: number | null;
  openReports: number | null;
  seasonEnd: string | null;
  lastAuditAt: string | null;
};

/** Contadores da entrada do admin (README › Dados). Cada um falha sozinho ("—"), sem derrubar a tela. */
export async function getAdminCounters(): Promise<AdminCounters> {
  const supabase = await createClient();
  const [students, classes, contentReports, reports, settings, audit] = await Promise.all([
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "student"),
    supabase.from("classes").select("id", { count: "exact", head: true }),
    supabase
      .from("content_reports")
      .select("id", { count: "exact", head: true })
      .eq("status", "open"),
    supabase.from("reports").select("id", { count: "exact", head: true }).eq("status", "open"),
    supabase.from("settings").select("season_end").eq("id", 1).maybeSingle(),
    supabase
      .from("audit_log")
      .select("created_at")
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  return {
    students: students.error ? null : (students.count ?? 0),
    classes: classes.error ? null : (classes.count ?? 0),
    openContentReports: contentReports.error ? null : (contentReports.count ?? 0),
    openReports: reports.error ? null : (reports.count ?? 0),
    seasonEnd: settings.error ? null : (settings.data?.season_end ?? null),
    lastAuditAt: audit.error ? null : (audit.data?.created_at ?? null),
  };
}

/** Pendências por seção para o trilho (Badge `new`): reports de conteúdo e denúncias abertos. */
export async function getAdminPendingCounts(): Promise<{ conteudo: number; moderacao: number }> {
  const supabase = await createClient();
  const [contentReports, reports] = await Promise.all([
    supabase
      .from("content_reports")
      .select("id", { count: "exact", head: true })
      .eq("status", "open"),
    supabase.from("reports").select("id", { count: "exact", head: true }).eq("status", "open"),
  ]);
  return {
    conteudo: contentReports.error ? 0 : (contentReports.count ?? 0),
    moderacao: reports.error ? 0 : (reports.count ?? 0),
  };
}
