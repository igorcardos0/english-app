import type { Metadata } from "next";

import { PageTitle } from "@/components/layout/page-title";
import { GameShowcase } from "@/components/sections/game-showcase";
import { ComingSoonBadge } from "@/components/ui/badge";
import { InlineAlert } from "@/components/ui/inline-alert";

export const metadata: Metadata = { title: "Jogos" };

/** Hub Jogos (RF-06) — a vitrine dos 12 jogos; o jogo livre chega na Onda 2. */
export default function GamesPage() {
  return (
    <>
      <PageTitle subtitle="Pratique as palavras das etapas que você já liberou.">Jogos</PageTitle>
      <InlineAlert
        variant="info"
        title={
          <span className="inline-flex flex-wrap items-center gap-2">
            Jogo livre <ComingSoonBadge />
          </span>
        }
      >
        Os 12 jogos ficam disponíveis assim que a trilha de estudo abrir.
      </InlineAlert>
      <section aria-labelledby="lista-jogos" className="flex flex-col gap-3">
        <h2 id="lista-jogos" className="type-h2 text-fg">
          Os 12 jogos
        </h2>
        <GameShowcase withDescriptions />
      </section>
    </>
  );
}
