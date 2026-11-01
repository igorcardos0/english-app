import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

/** Perfil inexistente ou excluído (perfil-configuracoes.md › Perfil público): Bit `surprised`. */
export default function ProfileNotFound() {
  return (
    <EmptyState
      mascot="surprised"
      title="Perfil não encontrado"
      description="A pessoa pode ter excluído a conta, ou o link está errado."
      action={
        <ButtonLink href="/ranking" variant="secondary">
          Ir para o ranking
        </ButtonLink>
      }
    />
  );
}
