import type { Metadata } from "next";

import { AuthCard, AuthHeading } from "@/components/auth/auth-card";
import { ExpiredResetLink, UpdatePasswordForm } from "@/components/auth/update-password-form";
import { hasRecoverySession } from "@/lib/account/recovery-session";
import { getSessionUser } from "@/lib/auth/dal";

export const metadata: Metadata = {
  title: "Crie uma senha nova",
  robots: { index: false, follow: false },
};

/**
 * Redefinir senha (auth.md). Só com a sessão aberta pelo link de recuperação (`/auth/callback?next=/redefinir-senha`);
 * sem ela — ou com uma sessão de login comum — mostra "link expirado".
 */
export default async function ResetPasswordPage() {
  const user = await getSessionUser();
  const valid = user !== null && (await hasRecoverySession());

  return (
    <AuthCard>
      {valid ? (
        <>
          <AuthHeading title="Crie uma senha nova" />
          <UpdatePasswordForm />
        </>
      ) : (
        <ExpiredResetLink headingLevel={1} />
      )}
    </AuthCard>
  );
}
