import type { Metadata } from "next";
import { Suspense } from "react";

import { HomeChatCard } from "@/components/chat/home-chat-card";
import { CLASS_CHAMPION_CODE, isRecentUnlock } from "@/components/home/class-champion";
import { ClassChampionCelebration } from "@/components/home/class-champion-celebration";
import {
  ClassCard,
  GoalCard,
  ReviewsCard,
  StageCard,
  StreakRiskAlert,
} from "@/components/home/home-cards";
import { RetryButton } from "@/components/home/retry-button";
import { StreakCounter } from "@/components/home/streak-counter";
import { PageTitle } from "@/components/layout/page-title";
import { ErrorState } from "@/components/ui/empty-state";
import { SkeletonBlock } from "@/components/ui/skeleton";
import { findAchievement } from "@/lib/achievements";
import { getMyProfile } from "@/lib/auth/dal";
import { getMyClass } from "@/lib/classes/queries";
import { getHomeSummary } from "@/lib/progress/home";
import { homeSubtitle, isNewStudent, stageCardState, streakAlert } from "@/lib/progress/home-state";

export const metadata: Metadata = { title: "Início" };

/**
 * Início (RF-04; docs/design/ux/inicio.md): em 3 segundos, o que fazer hoje. Server Component com
 * `get_home_summary()`. Ordem fixa: saudação → alerta de risco → Continuar → Meta + Revisões → Turma → Chat.
 * Turma: posição/XP da semana do resumo + emblema da própria turma (`classes`, sem `invite_code`). Chat: `HomeChatCard`
 * da frente .1 (contrato §2.6), em `Suspense` para não atrasar o resto da tela.
 * ≥ lg: 1 coluna em `size.container-app` com os cards de resumo em 2 colunas (navegacao.md §9 — o layout (main)
 * limita a largura a 600 px; 2/3 + 1/3 ficava espremido).
 */
export default async function HomePage() {
  const [result, profile, mine] = await Promise.all([
    getHomeSummary(),
    getMyProfile(),
    getMyClass(),
  ]);

  if (!result.ok) {
    return (
      <>
        <PageTitle>Olá, {profile?.displayName ?? ""}</PageTitle>
        <ErrorState
          title="Não deu para carregar seu resumo."
          description="Verifique sua conexão e tente de novo."
          action={<RetryButton />}
        />
      </>
    );
  }

  const { summary } = result;
  const stage = stageCardState(summary);
  const playHref = stage.kind === "path-done" ? "/jogos" : stage.href;
  const alert = streakAlert(summary, new Date());
  const isNew = isNewStudent(summary);
  const group = mine.ok ? mine.group : null;
  const champion = summary.achievements.find((a) => a.code === CLASS_CHAMPION_CODE);
  const celebrateChampion = isRecentUnlock(champion?.unlockedAt, new Date());

  return (
    <div className="flex flex-col gap-(--bt-space-stack-md)">
      <div className="flex min-w-0 flex-col gap-(--bt-space-stack-md)">
        <div className="flex items-start justify-between gap-3">
          <PageTitle subtitle={homeSubtitle(summary)} className="min-w-0">
            Olá, {summary.displayName}
          </PageTitle>
          <StreakCounter days={summary.streak.current} playedToday={summary.streak.playedToday} />
        </div>
        <StreakRiskAlert alert={alert} playHref={playHref} />
        <StageCard summary={summary} />
        <div className="grid grid-cols-2 gap-3">
          <GoalCard summary={summary} />
          <ReviewsCard summary={summary} isNew={isNew} />
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-(--bt-space-stack-md)">
        <ClassCard
          summary={summary}
          emblem={group ? { symbol: group.emblemSymbol, color: group.emblemColor } : null}
        />
        <Suspense fallback={<SkeletonBlock className="h-28 w-full" />}>
          <HomeChatCard />
        </Suspense>
      </div>
      {celebrateChampion ? (
        <ClassChampionCelebration
          title={findAchievement(CLASS_CHAMPION_CODE)?.title ?? "Turma campeã"}
        />
      ) : null}
    </div>
  );
}
