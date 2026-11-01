import type { Metadata } from "next";

import { AdminSectionPlaceholder } from "@/components/admin/admin-section-placeholder";
import { requireAdmin } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Conteúdo" };

/** /admin/conteudo — SR-FE-07: a página também chama requireAdmin(). */
export default async function AdminContentPage() {
  await requireAdmin();
  return (
    <AdminSectionPlaceholder
      title="Conteúdo"
      description="Níveis, etapas e palavras, com os erros reportados pelos alunos."
    />
  );
}
