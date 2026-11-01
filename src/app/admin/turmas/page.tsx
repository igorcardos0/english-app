import type { Metadata } from "next";

import { AdminSearch } from "@/components/admin/admin-toolbar";
import { NewClassButton } from "@/components/admin/class-dialog";
import { CopyCodeButton } from "@/components/admin/invite-code";
import { PageTitle } from "@/components/layout/page-title";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Emblem } from "@/components/ui/emblem";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { formatNumber } from "@/lib/admin/format";
import { listAdminClasses } from "@/lib/admin/queries/classes";
import type { SearchParams } from "@/lib/admin/queries/shared";
import { requireAdmin } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Turmas" };

/** /admin/turmas (RF-16, turmas.md): lista ordenada por XP da semana, Nova turma, copiar código. */
export default async function AdminClassesPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin();
  const params = await searchParams;
  const raw = Array.isArray(params.q) ? params.q[0] : params.q;
  const q = (raw ?? "").trim().slice(0, 60).toLocaleLowerCase("pt-BR");
  const classes = await listAdminClasses();
  const visible = classes?.filter((c) => !q || c.name.toLocaleLowerCase("pt-BR").includes(q)) ?? [];

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <PageTitle subtitle="Gerencie turmas, alunos e o progresso.">Turmas</PageTitle>
        <NewClassButton />
      </div>

      {classes === null ? (
        <Card>
          <EmptyState
            mascot={null}
            title="Não deu para carregar"
            description="Não deu para carregar as turmas. Tente de novo."
            action={
              <ButtonLink href="/admin/turmas" variant="secondary" iconStart="refresh">
                Tentar de novo
              </ButtonLink>
            }
          />
        </Card>
      ) : classes.length === 0 ? (
        <Card>
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <span className="text-fg-muted">
              <Icon name="users" size="lg" />
            </span>
            <h2 className="type-h3 text-fg">Nenhuma turma ainda</h2>
            <p className="type-body text-fg-muted">
              Crie a primeira e compartilhe o código com os alunos.
            </p>
            <NewClassButton />
          </div>
        </Card>
      ) : (
        <>
          <AdminSearch label="Buscar turma" maxLength={60} />
          <p className="type-body-sm text-fg-muted">
            {visible.length} {visible.length === 1 ? "turma" : "turmas"}
          </p>
          {visible.length === 0 ? (
            <p className="type-body text-fg">Nenhuma turma com esse nome.</p>
          ) : (
            <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {visible.map((klass) => (
                <Card
                  as="li"
                  key={klass.id}
                  variant="interactive"
                  className="flex items-start gap-3"
                >
                  <Emblem symbol={klass.emblemSymbol} color={klass.emblemColor} size="md" />
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <CardTitle level={2} href={`/admin/turmas/${klass.id}`} className="truncate">
                      {klass.name}
                    </CardTitle>
                    <p className="type-body-sm text-fg-muted">
                      {klass.members} {klass.members === 1 ? "aluno" : "alunos"} ·{" "}
                      {formatNumber(klass.weekXp)} XP
                    </p>
                    <div className="flex items-center gap-1">
                      <span className="type-number-sm text-fg">{klass.inviteCode}</span>
                      <CopyCodeButton code={klass.inviteCode} />
                    </div>
                  </div>
                </Card>
              ))}
            </ul>
          )}
        </>
      )}
    </>
  );
}
