import type { Metadata } from "next";
import Link from "next/link";

import { AUTH_LINK_CLASSES, AuthCard, AuthHeading } from "@/components/auth/auth-card";
import { PasswordResetForm } from "@/components/auth/password-reset-form";
import { InlineAlert } from "@/components/ui/inline-alert";
import { PASSWORD_RECOVERY_EMAIL_ENABLED } from "@/lib/auth/config";

export const metadata: Metadata = {
  title: "Recuperar senha",
  robots: { index: false, follow: false },
};

/**
 * Recuperar senha (auth.md). Enquanto não há SMTP próprio, mostra a mensagem honesta de docs/infra/smtp.md §6
 * (o SMTP embutido não entrega para alunos). Com `PASSWORD_RECOVERY_EMAIL_ENABLED`, o formulário neutro.
 */
export default function PasswordRecoveryPage() {
  return (
    <AuthCard>
      <AuthHeading title="Recuperar senha">
        {PASSWORD_RECOVERY_EMAIL_ENABLED ? (
          <p>Digite o e-mail da sua conta. Vamos enviar um link para você criar uma senha nova.</p>
        ) : null}
      </AuthHeading>
      {PASSWORD_RECOVERY_EMAIL_ENABLED ? (
        <PasswordResetForm />
      ) : (
        <>
          <InlineAlert variant="info">
            A recuperação de senha por e-mail ainda não está disponível. Fale com o administrador.
          </InlineAlert>
          <Link href="/entrar" className={AUTH_LINK_CLASSES}>
            Voltar para Entrar
          </Link>
        </>
      )}
    </AuthCard>
  );
}
