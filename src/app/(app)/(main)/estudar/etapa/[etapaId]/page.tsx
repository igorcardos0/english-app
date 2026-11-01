import type { Metadata } from "next";

import { RetryButton } from "@/components/study/retry-button";
import { StageGameCard, nextStageGame, stageGameState } from "@/components/study/stage-games";
import { StagePlayBar } from "@/components/study/stage-play-bar";
import { SubRouteTitle } from "@/components/study/sub-route-title";
import { WordList } from "@/components/study/word-list";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, ErrorState } from "@/components/ui/empty-state";
import { ProgressBar } from "@/components/ui/progress-bar";
import { currentStage } from "@/lib/study/normalize";
import { stageLabel } from "@/lib/study/play";
import { getStageContent, getStudyPath } from "@/lib/study/queries";

type Params = { etapaId: string };

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { etapaId } = await params;
  const res = await getStageContent(etapaId);
  return {
    title: res.ok ? stageLabel(res.stage.level.position, res.stage.stage.position) : "Etapa",
  };
}

/**
 * Etapa (estudar.md › Etapa): 3 jogos sorteados (todo/next/done) e as palavras; botão principal "Jogar {jogo}".
 * Sub-rota de Estudar: o `h1` é o título do AppHeader ("Nível N · Etapa M"), passado por <SubRouteTitle>.
 */
export default async function StagePage({ params }: { params: Promise<Params> }) {
  const { etapaId } = await params;
  const res = await getStageContent(etapaId);

  if (!res.ok) {
    if (res.code === "STAGE_NOT_AVAILABLE") {
      return (
        <EmptyState
          mascot="surprised"
          title="Esta etapa não está disponível."
          description="Ela pode ter saído da trilha. Escolha outra etapa."
          action={<ButtonLink href="/estudar">Voltar para a trilha</ButtonLink>}
        />
      );
    }
    return <ErrorState title="Não deu para carregar a etapa." action={<RetryButton />} />;
  }

  const { stage, level, progress, words, suggestedGames } = res.stage;
  const title = stageLabel(level.position, stage.position);

  if (!res.stage.unlocked) {
    const path = await getStudyPath();
    const current = path.ok ? currentStage(path.levels) : null;
    return (
      <>
        <SubRouteTitle title={title} />
        <EmptyState
          mascot="thinking"
          title="Esta etapa ainda está bloqueada"
          description="Conclua as etapas anteriores para liberar esta."
          action={
            <ButtonLink href={current ? `/estudar/etapa/${current.id}` : "/estudar"}>
              Ir para a etapa atual
            </ButtonLink>
          }
        />
      </>
    );
  }

  if (suggestedGames.length === 0) {
    return (
      <>
        <SubRouteTitle title={title} />
        <EmptyState
          mascot="surprised"
          title="Esta etapa está sendo ajustada"
          description="Tente outra etapa ou volte mais tarde."
          action={<ButtonLink href="/estudar">Voltar para a trilha</ButtonLink>}
        />
      </>
    );
  }

  const completedGames = progress.gameTypesCompleted;
  const next = progress.completed ? null : nextStageGame(suggestedGames, completedGames);
  const doneCount = Math.min(progress.gamesCompleted, progress.gamesRequired);

  return (
    <>
      <SubRouteTitle title={title} />
      <p className="type-body text-fg-muted">
        {stage.title} · {level.cefr}
      </p>
      <div className="grid gap-(--bt-space-stack-lg) lg:grid-cols-2 lg:items-start">
        <div className="flex flex-col gap-(--bt-space-stack-md)">
          <div className="flex items-center gap-3">
            <ProgressBar
              value={doneCount}
              max={progress.gamesRequired}
              variant="segmented"
              size="md"
              label="Progresso da etapa"
              valueText={
                progress.completed
                  ? "Etapa concluída"
                  : `${doneCount} de ${progress.gamesRequired} jogos feitos`
              }
              className="flex-1"
            />
            <span className="shrink-0 type-body-sm font-bold text-fg">
              {progress.completed
                ? "Etapa concluída"
                : `${doneCount} de ${progress.gamesRequired} jogos`}
            </span>
          </div>
          <section aria-labelledby="jogos-etapa" className="flex flex-col gap-2">
            <h2 id="jogos-etapa" className="type-h3 text-fg">
              Jogos desta etapa
            </h2>
            <ul className="flex flex-col gap-2">
              {suggestedGames.map((slug) => (
                <StageGameCard
                  key={slug}
                  stageId={stage.id}
                  slug={slug}
                  state={stageGameState(slug, completedGames, next)}
                />
              ))}
            </ul>
          </section>
        </div>
        <section aria-labelledby="palavras-etapa" className="flex flex-col gap-2">
          <h2 id="palavras-etapa" className="type-h3 text-fg">
            Palavras desta etapa ({words.length})
          </h2>
          <WordList words={words} />
        </section>
      </div>
      <StagePlayBar
        stageId={stage.id}
        next={next}
        games={suggestedGames}
        completed={progress.completed}
      />
    </>
  );
}
