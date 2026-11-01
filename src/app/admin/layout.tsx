import type { Metadata } from "next";
import type { ReactNode } from "react";

import { AdminHeader, AdminRail } from "@/components/layout/admin-shell";
import { SkipLink } from "@/components/ui/skip-link";
import { ToastProvider } from "@/components/ui/toast";
import { getAdminPendingCounts } from "@/lib/admin/queries/overview";
import { requireAdmin } from "@/lib/auth/dal";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · Admin · BitEnglish" },
  robots: { index: false, follow: false },
};

/**
 * AdminShell em modo foco (sem BottomNav). 1ª checagem no servidor: `requireAdmin()` (aluno → 404; admin aal1 → MFA).
 * Cada `page.tsx` chama `requireAdmin()` de novo (SR-FE-07: layout E página).
 */
export default async function AdminLayout({ children }: Readonly<{ children: ReactNode }>) {
  await requireAdmin();
  const pending = await getAdminPendingCounts();
  return (
    <ToastProvider>
      <div className="flex min-h-dvh flex-1 flex-col lg:pl-side-rail">
        <SkipLink />
        <AdminRail
          pending={{
            "/admin/conteudo": { count: pending.conteudo, noun: "erros reportados" },
            "/admin/moderacao": { count: pending.moderacao, noun: "denúncias abertas" },
          }}
        />
        <AdminHeader />
        <main
          id="conteudo"
          tabIndex={-1}
          className="mx-auto flex w-full max-w-admin flex-1 flex-col gap-(--bt-space-stack-md) px-gutter py-6 lg:px-8"
        >
          {children}
        </main>
      </div>
    </ToastProvider>
  );
}
