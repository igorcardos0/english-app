import type { Metadata } from "next";

import { DeleteAccountForm } from "@/components/account/delete-account-form";
import { Mascot } from "@/components/ui/brand-image";
import { Icon } from "@/components/ui/icon";
import { InlineAlert } from "@/components/ui/inline-alert";
import { requireUser } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Excluir conta" };

const DELETED = [
  "Seu perfil, progresso, XP, sequência e conquistas são apagados.",
  "Seus lembretes são desligados.",
  "Você sai da sua turma e do ranking.",
] as const;

/**
 * Excluir conta (RF-23, perfil-configuracoes.md). Sub-rota registrada em `SUB_ROUTES`: o `h1` "Excluir conta"
 * está no AppHeader (esta página não repete). A exclusão acontece em `deleteAccountAction` (reautenticação no servidor).
 */
export default async function DeleteAccountPage() {
  await requireUser();

  return (
    <div className="mx-auto flex w-full max-w-dialog flex-col gap-(--bt-space-stack-lg)">
      <Mascot pose="sad-encouraging" size="md" className="self-center" />
      <section aria-labelledby="excluir-saiba" className="flex flex-col gap-3">
        <h2 id="excluir-saiba" className="type-h3 text-fg">
          Antes de excluir, saiba:
        </h2>
        <ul className="flex flex-col gap-2 type-body text-fg">
          {DELETED.map((item) => (
            <li key={item} className="flex items-start gap-2">
              <span className="mt-0.5 text-fg-danger">
                <Icon name="trash" />
              </span>
              <span>{item}</span>
            </li>
          ))}
          <li className="flex items-start gap-2">
            <span className="mt-0.5 text-fg-info">
              <Icon name="info" />
            </span>
            <span>
              Suas mensagens no chat continuam visíveis, mas aparecem como &quot;usuário
              removido&quot;.
            </span>
          </li>
        </ul>
        <InlineAlert variant="danger" role="note">
          Não dá para desfazer.
        </InlineAlert>
      </section>
      <DeleteAccountForm />
    </div>
  );
}
