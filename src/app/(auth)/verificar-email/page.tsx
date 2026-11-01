import type { Metadata } from "next";
import Link from "next/link";

import { AUTH_LINK_CLASSES, AuthCard, AuthHeading } from "@/components/auth/auth-card";
import { Mascot } from "@/components/ui/brand-image";
import { InlineAlert } from "@/components/ui/inline-alert";

export const metadata: Metadata = {
  title: "Confira seu e-mail",
  robots: { index: false, follow: false },
};

/**
 * Verifique seu e-mail (auth.md). Só é usada se a confirmação de e-mail for religada (D-A2 desligou): texto neutro,
 * sem o e-mail na URL e sem dizer se a conta existe. O reenvio fica para quando houver SMTP próprio.
 */
export default function VerifyEmailPage() {
  return (
    <AuthCard>
      <AuthHeading title="Confira seu e-mail" before={<Mascot pose="thinking" size="md" />}>
        <p>Enviamos um link para o seu e-mail. Abra o link para ativar sua conta.</p>
      </AuthHeading>
      <InlineAlert variant="info">
        Não chegou em alguns minutos? Veja a caixa de spam ou promoções.
      </InlineAlert>
      <div className="flex flex-col items-start gap-1">
        <Link href="/cadastrar" className={AUTH_LINK_CLASSES}>
          Usar outro e-mail
        </Link>
        <p className="type-body text-fg-muted">
          Já confirmou?{" "}
          <Link href="/entrar" className={AUTH_LINK_CLASSES}>
            Entrar
          </Link>
        </p>
      </div>
    </AuthCard>
  );
}
