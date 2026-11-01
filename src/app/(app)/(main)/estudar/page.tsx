import type { Metadata } from "next";

import { PageTitle } from "@/components/layout/page-title";
import { ComingSoonBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "Estudar" };

/** Estudar (RF-05) — trilha, revisão e Tutor chegam na Onda 2. */
export default function StudyPage() {
  return (
    <>
      <PageTitle subtitle="Trilha de 5 níveis, revisão das palavras e o Tutor de IA.">
        Estudar
      </PageTitle>
      <Card aria-labelledby="estudar-vazio">
        <EmptyState
          mascot="thinking"
          titleId="estudar-vazio"
          badge={<ComingSoonBadge />}
          title="A trilha de estudo chega em breve"
          description="Cada etapa terá 10 palavras novas e 3 jogos. As revisões trazem de volta o que você aprendeu na hora certa."
          action={
            <ButtonLink href="/jogos" variant="secondary">
              Conhecer os jogos
            </ButtonLink>
          }
        />
      </Card>
    </>
  );
}
