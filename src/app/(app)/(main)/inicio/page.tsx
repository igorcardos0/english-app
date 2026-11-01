import type { Metadata } from "next";

import { PageTitle } from "@/components/layout/page-title";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ComingSoonBadge } from "@/components/ui/badge";
import { getMyProfile } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Início" };

/** Início (RF-04) — nesta onda só a saudação e o estado vazio da trilha (conteúdo real na Onda 2). */
export default async function HomePage() {
  const profile = await getMyProfile();
  const name = profile?.displayName ?? "";

  return (
    <>
      <PageTitle subtitle="Bora começar? Leva 5 minutos.">Olá, {name}</PageTitle>
      <Card aria-labelledby="trilha-titulo">
        <EmptyState
          mascot="happy"
          titleId="trilha-titulo"
          badge={<ComingSoonBadge />}
          title="Sua trilha está chegando"
          description="Em breve você joga sua primeira etapa por aqui: 10 palavras e 3 mini-jogos rápidos. Enquanto isso, ajuste sua meta diária."
          action={
            <ButtonLink href="/perfil/configuracoes" variant="primary">
              Ajustar minha meta
            </ButtonLink>
          }
        />
      </Card>
    </>
  );
}
