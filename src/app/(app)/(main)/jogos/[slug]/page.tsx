import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { defaultStageId, stageChoices } from "@/components/games-hub/availability";
import { StagePicker } from "@/components/games-hub/stage-picker";
import { RetryButton } from "@/components/study/retry-button";
import { IllustratedIcon } from "@/components/ui/brand-image";
import { EmptyState, ErrorState } from "@/components/ui/empty-state";
import { gameBySlug } from "@/lib/games";
import { getStudyPath } from "@/lib/study/queries";

type Params = { slug: string };

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  return { title: gameBySlug(slug)?.name ?? "Jogo" };
}

/**
 * Escolher etapa do jogo livre (jogos/README.md › Hub, "Escolher etapa"). O `h1` é o do AppHeader (sub-rota registrada
 * em app-routes.ts com o nome do jogo): esta página não repete o título.
 */
export default async function ChooseStagePage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const game = gameBySlug(slug);
  if (!game) notFound();

  const path = await getStudyPath();
  const header = (
    <div className="flex items-center gap-4 rounded-(--bt-card-radius) border-hairline border-(--bt-card-border) bg-(--bt-card-bg) p-4 shadow-(--bt-card-shadow)">
      <IllustratedIcon path={`games/game-${game.slug}`} size={64} />
      <p className="type-body text-fg-muted">{game.description}</p>
    </div>
  );

  if (!path.ok) {
    return (
      <>
        {header}
        <ErrorState title="Não deu para carregar as etapas." action={<RetryButton />} />
      </>
    );
  }

  const groups = stageChoices(path.levels, game.slug);
  const hasCompatible = groups.some((g) => g.stages.some((s) => !s.disabled));

  return (
    <>
      {header}
      {groups.length === 0 ? (
        <EmptyState
          mascot="surprised"
          title="Os jogos estão em manutenção."
          description="Volte daqui a pouco."
          headingLevel={2}
        />
      ) : (
        <>
          {!hasCompatible ? (
            <p className="type-body text-fg-muted">
              Desbloqueie mais etapas: as liberadas ainda não têm palavras para este jogo.
            </p>
          ) : null}
          <StagePicker
            slug={game.slug}
            groups={groups}
            defaultStageId={defaultStageId(path.levels, game.slug)}
          />
        </>
      )}
    </>
  );
}
