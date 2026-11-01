import type { Metadata } from "next";

import { ADMIN_SECTIONS } from "@/components/layout/admin-sections";
import { PageTitle } from "@/components/layout/page-title";
import { ComingSoonBadge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icon";
import { ListGroup, ListItemLink } from "@/components/ui/list-item";
import { requireAdmin } from "@/lib/auth/dal";

export const metadata: Metadata = { title: { absolute: "Administração · Admin · BitEnglish" } };

/** /admin — lista das 6 seções (admin/README.md › AdminShell). Contadores chegam com as seções (Onda 3). */
export default async function AdminHomePage() {
  await requireAdmin();
  return (
    <>
      <PageTitle subtitle="Escolha uma seção.">Administração</PageTitle>
      <nav aria-label="Seções da administração">
        <ListGroup>
          {ADMIN_SECTIONS.map((section) => (
            <li key={section.href}>
              <ListItemLink
                href={section.href}
                title={section.label}
                leading={<Icon name={section.glyph} />}
                value={<ComingSoonBadge />}
              />
            </li>
          ))}
        </ListGroup>
      </nav>
    </>
  );
}
