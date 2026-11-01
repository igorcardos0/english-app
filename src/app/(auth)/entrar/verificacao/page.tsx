import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AuthCard, AuthHeading } from "@/components/auth/auth-card";
import { MfaChallengeForm } from "@/components/auth/mfa-challenge-form";
import { getSessionUser } from "@/lib/auth/dal";
import { safeRedirectPath } from "@/lib/auth/redirect";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Verificação em duas etapas",
  robots: { index: false, follow: false },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * Desafio TOTP (auth.md › Desafio da verificação em duas etapas). Exige sessão (aal1 depois da senha); já em aal2
 * ou sem fator verificado não há o que verificar → segue para o destino.
 */
export default async function MfaChallengePage({ searchParams }: { searchParams: SearchParams }) {
  const user = await getSessionUser();
  if (!user) redirect("/entrar");

  const params = await searchParams;
  const voltar = safeRedirectPath(params.voltar, "") || null;
  const destination = safeRedirectPath(voltar);
  if (user.aal === "aal2") redirect(destination);

  const supabase = await createClient();
  const { data: factors } = await supabase.auth.mfa.listFactors();
  const hasVerifiedTotp = (factors?.totp ?? []).some((factor) => factor.status === "verified");
  if (!hasVerifiedTotp) redirect(destination);

  return (
    <AuthCard>
      <AuthHeading title="Digite o código do autenticador">
        <p>Abra seu app autenticador e digite o código de 6 dígitos do BitEnglish.</p>
      </AuthHeading>
      <MfaChallengeForm voltar={voltar} />
    </AuthCard>
  );
}
