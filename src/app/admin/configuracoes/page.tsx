import type { Metadata } from "next";

import { AdminSectionPlaceholder } from "@/components/admin/admin-section-placeholder";
import { requireAdmin } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Configurações" };

/** /admin/configuracoes — SR-FE-07: a página também chama requireAdmin(). */
export default async function AdminSettingsPage() {
  await requireAdmin();
  return (
    <AdminSectionPlaceholder
      title="Configurações"
      description="Temporada do ranking, limites do chat e recursos ligados ou desligados."
    />
  );
}
