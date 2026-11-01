import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ClassDetailTabs } from "@/components/admin/class-detail-tabs";
import { EditClassButton } from "@/components/admin/class-dialog";
import { InviteCodePanel } from "@/components/admin/invite-code";
import { TargetHistory } from "@/components/admin/target-history";
import { IllustratedIcon } from "@/components/ui/brand-image";
import { Card } from "@/components/ui/card";
import { Emblem } from "@/components/ui/emblem";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { StatCard } from "@/components/ui/stat-card";
import { formatNumber } from "@/lib/admin/format";
import { getClassDetail } from "@/lib/admin/queries/classes";
import { listClassOptions } from "@/lib/admin/queries/people";
import { loadProfileNames, UUID_PATTERN } from "@/lib/admin/queries/shared";
import { requireAdmin } from "@/lib/auth/dal";
import { getPublicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Turma" };

type Params = Promise<{ id: string }>;

/** /admin/turmas/[id] — detalhe (turmas.md): emblema, código, 3 StatCards, Tabs e histórico. */
export default async function AdminClassPage({ params }: { params: Params }) {
  await requireAdmin();
  const { id } = await params;
  if (!UUID_PATTERN.test(id)) notFound();
  const [detail, classes] = await Promise.all([getClassDetail(id), listClassOptions()]);
  if (detail === null) notFound();

  const back = (
    <Link
      href="/admin/turmas"
      className="inline-flex min-h-touch-target items-center gap-1 type-label text-fg"
    >
      <Icon name="chevron-left" />
      <span>Turmas</span>
    </Link>
  );
  if (detail === "error") {
    return (
      <>
        {back}
        <h1 tabIndex={-1} className="type-h1 text-fg">
          Turma
        </h1>
        <Card>
          <EmptyState
            mascot={null}
            title="Não deu para carregar"
            description="Tente de novo em instantes."
          />
        </Card>
      </>
    );
  }

  const { klass, members, weekRank, seasonRank } = detail;
  const supabase = await createClient();
  const { data: history } = await supabase
    .from("audit_log")
    .select("id, action, details, created_at, actor_id")
    .eq("target_type", "class")
    .eq("target_id", klass.id)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(5);
  const actors = await loadProfileNames(
    supabase,
    (history ?? []).map((h) => h.actor_id),
  );
  const avg = klass.members > 0 ? Math.round(klass.weekXp / klass.members) : 0;

  return (
    <>
      {back}
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-6">
        <div className="flex min-w-0 flex-col gap-4">
          <Card className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <Emblem
                symbol={klass.emblemSymbol}
                color={klass.emblemColor}
                size="md"
                name={klass.name}
              />
              <h1 tabIndex={-1} className="min-w-0 flex-1 truncate type-h1 text-fg">
                {klass.name}
              </h1>
              <EditClassButton
                klass={{
                  id: klass.id,
                  name: klass.name,
                  symbol: klass.emblemSymbol,
                  color: klass.emblemColor,
                }}
              />
            </div>
            <InviteCodePanel
              classId={klass.id}
              className={klass.name}
              code={klass.inviteCode}
              siteUrl={getPublicEnv().NEXT_PUBLIC_SITE_URL}
            />
          </Card>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-3" aria-label="Números da turma">
            <li className="min-w-0">
              <StatCard
                icon={<IllustratedIcon path="features/vocabulary" size={40} />}
                value={formatNumber(klass.members)}
                label="alunos"
                className="h-full"
              />
            </li>
            <li className="min-w-0">
              <StatCard
                icon={<IllustratedIcon path="gamification/xp-coin" size={40} />}
                value={formatNumber(klass.weekXp)}
                label="XP na semana"
                className="h-full"
              />
            </li>
            <li className="min-w-0">
              <StatCard
                icon={<IllustratedIcon path="gamification/star" size={40} />}
                value={formatNumber(avg)}
                label="XP médio por aluno"
                className="h-full"
              />
            </li>
          </ul>
          <Card>
            <ClassDetailTabs
              klass={{
                id: klass.id,
                name: klass.name,
                symbol: klass.emblemSymbol,
                color: klass.emblemColor,
                inviteCode: klass.inviteCode,
              }}
              members={members}
              classes={classes}
              weekRank={weekRank}
              seasonRank={seasonRank}
            />
          </Card>
        </div>
        <TargetHistory
          title="Últimas ações sobre esta turma"
          entries={(history ?? []).map((h) => ({
            id: h.id,
            action: h.action,
            details:
              h.details && typeof h.details === "object" && !Array.isArray(h.details)
                ? (h.details as Record<string, unknown>)
                : {},
            createdAt: h.created_at,
            actorName: h.actor_id ? (actors.get(h.actor_id)?.displayName ?? null) : null,
          }))}
          auditHref={`/admin/auditoria?alvo=class&alvoId=${klass.id}`}
        />
      </div>
    </>
  );
}
