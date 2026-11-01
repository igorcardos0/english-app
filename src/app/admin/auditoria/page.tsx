import type { Metadata } from "next";

import { AdminSectionPlaceholder } from "@/components/admin/admin-section-placeholder";
import { requireAdmin } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Auditoria" };

/** /admin/auditoria — SR-FE-07: a página também chama requireAdmin(). */
export default async function AdminAuditPage() {
  await requireAdmin();
  return (
    <AdminSectionPlaceholder
      title="Auditoria"
      description="Registro de todas as ações administrativas, só para leitura."
    />
  );
}
