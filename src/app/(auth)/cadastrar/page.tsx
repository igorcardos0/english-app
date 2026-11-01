import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AuthCard, AuthHeading } from "@/components/auth/auth-card";
import { SignUpForm } from "@/components/auth/sign-up-form";
import { Mascot } from "@/components/ui/brand-image";
import { InlineAlert } from "@/components/ui/inline-alert";
import { getSessionUser } from "@/lib/auth/dal";
import { parseClassCode } from "@/lib/classes/schema";

export const metadata: Metadata = { title: "Criar conta", robots: { index: false, follow: false } };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * Cadastrar (auth.md › Cadastrar). Aceita `?codigo=RAIO-7K2` (só exibido se tiver o formato do código) e
 * `?foco=codigo` da landing; os dois seguem para o passo 4 do onboarding. Quem já tem sessão vai para o Início.
 */
export default async function SignUpPage({ searchParams }: { searchParams: SearchParams }) {
  if (await getSessionUser()) redirect("/inicio");

  const params = await searchParams;
  const codigo = parseClassCode(params.codigo);
  const foco = params.foco === "codigo";

  return (
    <AuthCard aside={<Mascot pose="three-quarter" size="lg" />}>
      {codigo ? (
        <InlineAlert variant="info">
          Código da turma <strong className="type-number">{codigo}</strong> guardado. Você entra na
          turma no fim do cadastro.
        </InlineAlert>
      ) : null}
      <AuthHeading
        title="Crie sua conta grátis"
        before={<Mascot pose="three-quarter" size="sm" className="lg:hidden" />}
      >
        <p>Leva menos de um minuto.</p>
      </AuthHeading>
      <SignUpForm codigo={codigo} foco={foco && !codigo} />
    </AuthCard>
  );
}
