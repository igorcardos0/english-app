import type { Metadata } from "next";

import { AdminSectionPlaceholder } from "@/components/admin/admin-section-placeholder";
import { requireAdmin } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Pessoas" };

/** /admin/pessoas — SR-FE-07: a página também chama requireAdmin(). */
export default async function AdminPeoplePage() {
  await requireAdmin();
  return (
    <AdminSectionPlaceholder
      title="Pessoas"
      description="Buscar alunos, ver progresso, suspender, banir e mudar papel, com auditoria."
    />
  );
}
