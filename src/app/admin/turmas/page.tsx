import type { Metadata } from "next";

import { AdminSectionPlaceholder } from "@/components/admin/admin-section-placeholder";
import { requireAdmin } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Turmas" };

/** /admin/turmas — SR-FE-07: a página também chama requireAdmin(). */
export default async function AdminClassesPage() {
  await requireAdmin();
  return (
    <AdminSectionPlaceholder
      title="Turmas"
      description="Criar turmas, escolher emblema, gerar códigos de convite e mover alunos."
    />
  );
}
