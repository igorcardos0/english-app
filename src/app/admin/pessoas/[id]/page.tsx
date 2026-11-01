import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PersonActions } from "@/components/admin/person-actions";
import { PersonStatusBadge } from "@/components/admin/person-status-badge";
import { TargetHistory } from "@/components/admin/target-history";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { IllustratedIcon } from "@/components/ui/brand-image";
import { Card, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { StatCard } from "@/components/ui/stat-card";
import { formatNumber } from "@/lib/admin/format";
import { personStatus } from "@/lib/admin/labels";
import { getPersonDetail, listClassOptions } from "@/lib/admin/queries/people";
import { loadProfileNames, UUID_PATTERN } from "@/lib/admin/queries/shared";
import { personActionRules } from "@/lib/admin/rules";
import { requireAdmin } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Pessoa" };

type Params = Promise<{ id: string }>;

/** /admin/pessoas/[id] — detalhe (pessoas.md): cabeçalho, StatCards, trilha, ações e histórico da auditoria. */
export default async function AdminPersonPage({ params }: { params: Params }) {
  const me = await requireAdmin();
  const { id } = await params;
  if (!UUID_PATTERN.test(id)) notFound();

  const [detail, classes] = await Promise.all([getPersonDetail(id), listClassOptions()]);
  if (detail === null) notFound();

  const back = (
    <Link
      href="/admin/pessoas"
      className="inline-flex min-h-touch-target items-center gap-1 type-label text-fg"
    >
      <Icon name="chevron-left" />
      <span>Pessoas</span>
    </Link>
  );

  if (detail === "error") {
    return (
      <>
        {back}
        <h1 tabIndex={-1} className="type-h1 text-fg">
          Pessoa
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

  const { person, stats, trail, history } = detail;
  const supabase = await createClient();
  const actors = await loadProfileNames(
    supabase,
    history.map((h) => h.actorId),
  );
  const status = personStatus(person);
  const rules = personActionRules({
    selfId: me.id,
    targetId: person.id,
    targetRole: person.role,
    hasClass: person.class_id !== null,
    suspended: status === "suspended",
    banned: person.banned,
  });

  return (
    <>
      {back}
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-6">
        <div className="flex min-w-0 flex-col gap-4">
          <Card className="flex items-start gap-4">
            <Avatar avatarKey={person.avatar_key} size="lg" />
            <div className="flex min-w-0 flex-col gap-1">
              <h1 tabIndex={-1} className="type-h1 break-words text-fg">
                {person.display_name}
              </h1>
              <p className="truncate type-body-sm text-fg-muted">{person.email ?? "sem e-mail"}</p>
              <div className="flex flex-wrap items-center gap-2">
                <PersonStatusBadge banned={person.banned} suspendedUntil={person.suspended_until} />
                {person.role === "admin" ? (
                  <Badge variant="admin" glyph="shield">
                    Admin
                  </Badge>
                ) : (
                  <Badge variant="brand">Aluno</Badge>
                )}
              </div>
              <p className="type-body-sm text-fg">{person.class_name ?? "Sem turma"}</p>
            </div>
          </Card>

          <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Progresso">
            <li className="min-w-0">
              <StatCard
                icon={<IllustratedIcon path="gamification/level-badge" size={40} />}
                value={`Nível ${detail.level}`}
                label="nível atual"
                className="h-full"
              />
            </li>
            <li className="min-w-0">
              <StatCard
                icon={<IllustratedIcon path="gamification/xp-coin" size={40} />}
                value={formatNumber(stats.xpTotal)}
                label="XP total"
                className="h-full"
              />
            </li>
            <li className="min-w-0">
              <StatCard
                icon={<IllustratedIcon path="gamification/streak-flame" size={40} />}
                value={formatNumber(stats.streak)}
                label="dias seguidos"
                className="h-full"
              />
            </li>
            <li className="min-w-0">
              <StatCard
                icon={<IllustratedIcon path="features/vocabulary" size={40} />}
                value={formatNumber(stats.wordsLearned)}
                label="palavras aprendidas"
                className="h-full"
              />
            </li>
          </ul>
          <p className="type-body text-fg">
            {trail
              ? `Trilha: Nível ${trail.level} · Etapa ${trail.stage}`
              : "Trilha: ainda não começou"}{" "}
            · {formatNumber(stats.weekXp)} XP na semana
          </p>

          <TargetHistory
            title="Últimas ações sobre esta pessoa"
            entries={history.map((h) => ({
              id: h.id,
              action: h.action,
              details: h.details,
              createdAt: h.createdAt,
              actorName: h.actorId ? (actors.get(h.actorId)?.displayName ?? null) : null,
            }))}
            auditHref={`/admin/auditoria?alvo=user&alvoId=${person.id}`}
          />
        </div>

        <Card aria-labelledby="acoes-pessoa" className="flex flex-col gap-3">
          <CardTitle id="acoes-pessoa">Ações</CardTitle>
          <PersonActions
            person={{
              id: person.id,
              name: person.display_name,
              role: person.role,
              classId: person.class_id,
              className: person.class_name,
            }}
            classes={classes}
            rules={rules}
          />
        </Card>
      </div>
    </>
  );
}
