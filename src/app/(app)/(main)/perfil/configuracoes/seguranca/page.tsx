import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { MfaSettings } from "@/components/auth/mfa-settings";
import { ErrorState } from "@/components/ui/empty-state";
import { getMyProfile, requireUser } from "@/lib/auth/dal";
import { safeRedirectPath } from "@/lib/auth/redirect";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Segurança" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * Segurança › Verificação em duas etapas (auth.md; D-A3, SR-FE-08). Só admin (aluno → 404, sem revelar a tela).
 * Sub-rota registrada em `SUB_ROUTES`: o `h1` "Segurança" está no AppHeader. `requireAdmin` manda o admin sem
 * fator para cá com `?voltar=/admin`.
 */
export default async function SecuritySettingsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await requireUser();
  const profile = await getMyProfile();
  if (!profile || profile.role !== "admin") notFound();

  const params = await searchParams;
  const voltar = safeRedirectPath(params.voltar, "") || null;

  const supabase = await createClient();
  const { data: factors, error } = await supabase.auth.mfa.listFactors();
  if (error || !factors) {
    return (
      <ErrorState
        title="Não deu para carregar"
        description="Não deu para ver a verificação em duas etapas agora. Verifique sua conexão e tente de novo."
      />
    );
  }
  const verified = factors.totp.find((factor) => factor.status === "verified") ?? null;

  return (
    <div className="mx-auto flex w-full max-w-dialog flex-col gap-(--bt-space-stack-lg)">
      <MfaSettings verifiedFactorId={verified?.id ?? null} voltar={voltar} />
    </div>
  );
}
