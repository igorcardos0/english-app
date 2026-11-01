import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AuthCard, AuthHeading } from "@/components/auth/auth-card";
import { NoticeToast } from "@/components/auth/notice-toast";
import { SignInForm } from "@/components/auth/sign-in-form";
import { InlineAlert } from "@/components/ui/inline-alert";
import { SIGN_IN_NOTICES, signInNoticeKey } from "@/lib/auth/config";
import { getSessionUser } from "@/lib/auth/dal";
import { safeRedirectPath } from "@/lib/auth/redirect";

export const metadata: Metadata = { title: "Entrar", robots: { index: false, follow: false } };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * Entrar (auth.md › Entrar). Quem já tem sessão vai para o Início. `?voltar=` passa por `safeRedirectPath`;
 * `?aviso=` aceita só a allow-list de `SIGN_IN_NOTICES` (o valor do parâmetro nunca é exibido).
 */
export default async function SignInPage({ searchParams }: { searchParams: SearchParams }) {
  if (await getSessionUser()) redirect("/inicio");

  const params = await searchParams;
  const voltar = safeRedirectPath(params.voltar, "") || null;
  const noticeKey = signInNoticeKey(params.aviso);
  const notice = noticeKey ? SIGN_IN_NOTICES[noticeKey] : null;

  return (
    <AuthCard>
      {notice?.kind === "toast" ? <NoticeToast message={notice.message} /> : null}
      {notice?.kind === "alert" ? (
        <InlineAlert variant="warning" role="status">
          {notice.message}
        </InlineAlert>
      ) : null}
      <AuthHeading title="Que bom ver você de novo">
        <p>Entre para continuar sua sequência.</p>
      </AuthHeading>
      <SignInForm voltar={voltar} />
    </AuthCard>
  );
}
