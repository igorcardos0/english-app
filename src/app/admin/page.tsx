import type { Metadata } from "next";

import { ADMIN_SECTIONS } from "@/components/layout/admin-sections";
import { PageTitle } from "@/components/layout/page-title";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icon";
import { ListGroup, ListItemLink } from "@/components/ui/list-item";
import { formatNumber, formatRelative, formatShortDate } from "@/lib/admin/format";
import { getAdminCounters, type AdminCounters } from "@/lib/admin/queries/overview";
import { requireAdmin } from "@/lib/auth/dal";

export const metadata: Metadata = { title: { absolute: "Administração · Admin · BitEnglish" } };

function plural(n: number, one: string, many: string): string {
  return `${formatNumber(n)} ${n === 1 ? one : many}`;
}

/** Texto do contador de cada seção (README › Microcopy); falha → "—" e a seção continua acessível. */
function counterFor(href: string, c: AdminCounters): { text: string; badge?: number } {
  switch (href) {
    case "/admin/pessoas":
      return { text: c.students === null ? "—" : plural(c.students, "aluno", "alunos") };
    case "/admin/turmas":
      return { text: c.classes === null ? "—" : plural(c.classes, "turma", "turmas") };
    case "/admin/conteudo":
      if (c.openContentReports === null) return { text: "—" };
      return c.openContentReports === 0
        ? { text: "Nenhum erro reportado" }
        : {
            text: plural(c.openContentReports, "erro reportado", "erros reportados"),
            badge: c.openContentReports,
          };
    case "/admin/moderacao":
      if (c.openReports === null) return { text: "—" };
      return c.openReports === 0
        ? { text: "Nenhuma denúncia aberta" }
        : {
            text: plural(c.openReports, "denúncia aberta", "denúncias abertas"),
            badge: c.openReports,
          };
    case "/admin/configuracoes":
      return { text: c.seasonEnd ? `Temporada até ${formatShortDate(c.seasonEnd)}` : "—" };
    case "/admin/auditoria":
      return {
        text: c.lastAuditAt ? `Última ação ${formatRelative(c.lastAuditAt)}` : "Nenhuma ação ainda",
      };
    default:
      return { text: "" };
  }
}

/** /admin — entrada (admin/README.md › AdminShell): as 6 seções com o contador que pede atenção. */
export default async function AdminHomePage() {
  await requireAdmin();
  const counters = await getAdminCounters();
  return (
    <>
      <PageTitle subtitle="Escolha uma seção.">Administração</PageTitle>
      <nav aria-label="Seções da administração">
        <ListGroup>
          {ADMIN_SECTIONS.map((section) => {
            const counter = counterFor(section.href, counters);
            return (
              <li key={section.href}>
                <ListItemLink
                  href={section.href}
                  title={section.label}
                  subtitle={counter.text}
                  leading={<Icon name={section.glyph} />}
                  value={
                    counter.badge ? (
                      <Badge variant="new">{formatNumber(counter.badge)}</Badge>
                    ) : undefined
                  }
                />
              </li>
            );
          })}
        </ListGroup>
      </nav>
    </>
  );
}
