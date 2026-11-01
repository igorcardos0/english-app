import type { Metadata } from "next";

import { RetryButton } from "@/components/home/retry-button";
import { AchievementsGrid } from "@/components/profile/achievements-grid";
import { FIRST_ACHIEVEMENT_TEXT } from "@/components/profile/profile-sections";
import { ErrorState } from "@/components/ui/empty-state";
import { MascotBubble } from "@/components/ui/mascot-bubble";
import { ProgressBar } from "@/components/ui/progress-bar";
import { ACHIEVEMENTS } from "@/lib/achievements";
import { getMyAchievements } from "@/lib/progress/home";
import { achievementViews } from "@/lib/progress/achievements-view";

export const metadata: Metadata = { title: "Conquistas" };

/**
 * /perfil/conquistas (perfil-configuracoes.md › Tela: Conquistas). Sub-rota: o `h1` "Conquistas" é o do AppHeader
 * (registrado pela frente .1 em app-routes.ts) — a página não repete o título.
 */
export default async function AchievementsPage() {
  const unlocked = await getMyAchievements();
  if (!unlocked) {
    return (
      <ErrorState
        title="Não deu para carregar suas conquistas."
        description="Verifique sua conexão e tente de novo."
        action={<RetryButton />}
      />
    );
  }

  const views = achievementViews(unlocked);
  const count = views.filter((v) => v.unlocked).length;
  const total = ACHIEVEMENTS.length;

  return (
    <div className="flex flex-col gap-(--bt-space-stack-md)">
      <div className="flex flex-col gap-2">
        <p className="type-body text-fg">
          {count} de {total} desbloqueadas
        </p>
        <ProgressBar
          value={count}
          max={total}
          variant={count === total ? "success" : "default"}
          label="Conquistas desbloqueadas"
          valueText={`${count} de ${total} desbloqueadas`}
        />
      </div>
      {count === 0 ? <MascotBubble pose="thinking">{FIRST_ACHIEVEMENT_TEXT}</MascotBubble> : null}
      <AchievementsGrid views={views} />
    </div>
  );
}
