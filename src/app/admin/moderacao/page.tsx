import type { Metadata } from "next";

import { AdminSectionPlaceholder } from "@/components/admin/admin-section-placeholder";
import { requireAdmin } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Moderação" };

/** /admin/moderacao — SR-FE-07: a página também chama requireAdmin(). */
export default async function AdminModerationPage() {
  await requireAdmin();
  return (
    <AdminSectionPlaceholder
      title="Moderação"
      description="Denúncias abertas, mensagens filtradas e ações de moderação do chat."
    />
  );
}
