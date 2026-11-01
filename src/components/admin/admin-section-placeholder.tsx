import { PageTitle } from "@/components/layout/page-title";
import { ComingSoonBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

/** Casca de seção do admin com estado "chega em breve" (conteúdo real na Onda 3). Sem mascote no admin. */
export function AdminSectionPlaceholder({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <>
      <PageTitle>{title}</PageTitle>
      <Card aria-labelledby="secao-em-breve">
        <EmptyState
          mascot={null}
          titleId="secao-em-breve"
          badge={<ComingSoonBadge />}
          title={`${title} chega em breve`}
          description={description}
          action={
            <ButtonLink href="/admin" variant="secondary" iconStart="arrow-left">
              Voltar para a Administração
            </ButtonLink>
          }
        />
      </Card>
    </>
  );
}
