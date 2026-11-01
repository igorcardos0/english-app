import type { Metadata } from "next";

import { PageTitle } from "@/components/layout/page-title";
import { LevelSection } from "@/components/study/level-path";
import { RetryButton } from "@/components/study/retry-button";
import { ScrollToCurrent } from "@/components/study/scroll-to-current";
import { ReviewCard, TutorCard } from "@/components/study/study-cards";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, ErrorState } from "@/components/ui/empty-state";
import { MascotBubble } from "@/components/ui/mascot-bubble";
import { currentStage } from "@/lib/study/normalize";
import { getReviewOverview, getStudyPath } from "@/lib/study/queries";

export const metadata: Metadata = { title: "Estudar" };

/** Estudar (RF-05, estudar.md › Trilha): cards Revisão e Tutor + trilha de 5 níveis em zigue-zague. */
export default async function StudyPage() {
  const [path, review] = await Promise.all([getStudyPath(), getReviewOverview()]);
  const dueCount = review.ok ? review.overview.dueCount : null;

  if (!path.ok) {
    return (
      <>
        <PageTitle>Estudar</PageTitle>
        <ErrorState title="Não deu para carregar a trilha." action={<RetryButton />} />
      </>
    );
  }

  const levels = path.levels.filter((l) => l.stages.length > 0);
  const current = currentStage(levels);
  const allDone = levels.length > 0 && levels.every((l) => l.stages.every((s) => s.completed));

  return (
    <>
      <PageTitle>Estudar</PageTitle>
      {allDone ? (
        <Card variant="highlight" aria-labelledby="trilha-concluida">
          <MascotBubble
            pose="trophy"
            title={<span id="trilha-concluida">Você concluiu a trilha!</span>}
          >
            Continue praticando no hub Jogos.
          </MascotBubble>
          <ButtonLink href="/jogos" fullWidth className="mt-4">
            Ir para Jogos
          </ButtonLink>
        </Card>
      ) : null}
      <div className="grid gap-(--bt-space-stack-md) lg:grid-cols-2 lg:items-start">
        <div className="flex flex-col gap-(--bt-space-stack-md) lg:sticky lg:top-4">
          <ReviewCard dueCount={dueCount} />
          <TutorCard />
        </div>
        {levels.length === 0 ? (
          <EmptyState
            mascot="surprised"
            title="A trilha está em manutenção"
            description="Volte daqui a pouco. Enquanto isso, faça suas revisões."
            action={
              dueCount ? (
                <ButtonLink href="/revisao">Ir para Revisão</ButtonLink>
              ) : (
                <Button disabled>Ir para Revisão</Button>
              )
            }
          />
        ) : (
          <div className="flex flex-col gap-section">
            {levels.map((level, i) => (
              <LevelSection
                key={level.id}
                level={level}
                previousLevelPosition={i > 0 ? (levels[i - 1]?.position ?? null) : null}
                currentStageId={current?.id ?? null}
              />
            ))}
            <ScrollToCurrent />
          </div>
        )}
      </div>
    </>
  );
}
