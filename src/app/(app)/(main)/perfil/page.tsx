import type { Metadata } from "next";
import Link from "next/link";

import { RetryButton } from "@/components/home/retry-button";
import {
  AchievementsPreview,
  LevelLine,
  ProfileStats,
} from "@/components/profile/profile-sections";
import { Avatar } from "@/components/ui/avatar";
import { ErrorState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { ListGroup, ListItemLink } from "@/components/ui/list-item";
import { getMyProfile } from "@/lib/auth/dal";
import { getHomeSummary, getProfileStats } from "@/lib/progress/home";
import { achievementViews } from "@/lib/progress/achievements-view";

export const metadata: Metadata = { title: "Perfil" };

/**
 * Perfil (RF-13; perfil-configuracoes.md › Tela: Perfil): identidade, nível/XP, 4 StatCards e o card de conquistas.
 * Dados: `get_home_summary()` (sequência, XP, nível, turma, conquistas) + `user_stats` (palavras e etapas), em paralelo.
 * ≥ lg: 2 colunas (identidade + estatísticas | conquistas).
 */
export default async function ProfilePage() {
  const [profile, result, stats] = await Promise.all([
    getMyProfile(),
    getHomeSummary(),
    getProfileStats(),
  ]);
  const name = profile?.displayName ?? "";

  const identity = (
    <section aria-label="Identidade" className="flex flex-col items-center gap-3 pt-2 text-center">
      <Link href="/perfil/configuracoes" aria-label="Trocar avatar" className="rounded-md">
        <Avatar avatarKey={profile?.avatarKey} size="lg" />
      </Link>
      <h1 tabIndex={-1} className="max-w-full truncate type-h1 text-fg">
        {name}
      </h1>
      {result.ok ? (
        <LevelLine
          level={result.summary.xp.level}
          xp={result.summary.xp.total}
          className={result.summary.class?.name ?? null}
        />
      ) : null}
    </section>
  );

  const settings = (
    <ListGroup>
      <li>
        <ListItemLink
          href="/perfil/configuracoes"
          title="Configurações"
          subtitle="Nome, avatar, meta diária, tema e conta"
          leading={<Icon name="sliders" />}
        />
      </li>
    </ListGroup>
  );

  if (!result.ok) {
    return (
      <>
        {identity}
        <ErrorState
          title="Não deu para carregar seu progresso."
          description="Verifique sua conexão e tente de novo."
          action={<RetryButton />}
        />
        {settings}
      </>
    );
  }

  const { summary } = result;
  return (
    <div className="flex flex-col gap-(--bt-space-stack-md) lg:grid lg:grid-cols-2 lg:items-start lg:gap-6">
      <div className="flex min-w-0 flex-col gap-(--bt-space-stack-md)">
        {identity}
        <ProfileStats
          current={summary.streak.current}
          longest={summary.streak.longest}
          wordsLearned={stats?.wordsLearned ?? null}
          stagesCompleted={stats?.stagesCompleted ?? null}
        />
      </div>
      <div className="flex min-w-0 flex-col gap-(--bt-space-stack-md)">
        <AchievementsPreview views={achievementViews(summary.achievements)} />
        {settings}
      </div>
    </div>
  );
}
