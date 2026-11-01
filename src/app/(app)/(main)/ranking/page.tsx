import type { Metadata } from "next";

import { PageTitle } from "@/components/layout/page-title";
import { ComingSoonBadge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "Ranking" };

/** Ranking (RF-10/RF-11) — pessoas e turmas chegam na Onda 3. */
export default function RankingPage() {
  return (
    <>
      <PageTitle subtitle="Pessoas e turmas, por semana, mês e temporada.">Ranking</PageTitle>
      <Card aria-labelledby="ranking-vazio">
        <EmptyState
          mascot="trophy"
          titleId="ranking-vazio"
          badge={<ComingSoonBadge />}
          title="O ranking chega em breve"
          description="Quando abrir, você vê quem está mandando bem na semana e a posição da sua turma."
        />
      </Card>
    </>
  );
}
