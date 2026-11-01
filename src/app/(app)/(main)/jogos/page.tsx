import type { Metadata } from "next";

import { isGameAvailable } from "@/components/games-hub/availability";
import { GameCard } from "@/components/games-hub/game-card";
import { PageTitle } from "@/components/layout/page-title";
import { RetryButton } from "@/components/study/retry-button";
import { EmptyState, ErrorState } from "@/components/ui/empty-state";
import { GAMES } from "@/lib/games";
import { getStudyPath } from "@/lib/study/queries";

export const metadata: Metadata = { title: "Jogos" };

const SUBTITLE = "Pratique as palavras das etapas que você já liberou.";

/** Hub Jogos (RF-06; jogos/README.md › Tela: Hub Jogos): 12 GameCards; indisponível sem etapa liberada compatível. */
export default async function GamesPage() {
  const path = await getStudyPath();

  if (!path.ok) {
    return (
      <>
        <PageTitle subtitle={SUBTITLE}>Jogos</PageTitle>
        <ErrorState title="Não deu para carregar os jogos." action={<RetryButton />} />
      </>
    );
  }

  const levels = path.levels.filter((level) => level.stages.length > 0);
  if (levels.length === 0) {
    return (
      <>
        <PageTitle subtitle={SUBTITLE}>Jogos</PageTitle>
        <EmptyState
          mascot="surprised"
          title="Os jogos estão em manutenção."
          description="Volte daqui a pouco."
        />
      </>
    );
  }

  return (
    <>
      <PageTitle subtitle={SUBTITLE}>Jogos</PageTitle>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {GAMES.map((game) => (
          <li key={game.slug}>
            <GameCard game={game} unavailable={!isGameAvailable(levels, game.slug)} />
          </li>
        ))}
      </ul>
    </>
  );
}
