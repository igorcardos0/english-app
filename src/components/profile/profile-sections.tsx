import Link from "next/link";

import { BrandImage, IllustratedIcon } from "@/components/ui/brand-image";
import { ComingSoonBadge } from "@/components/ui/badge";
import { Card, CardTitle } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { MascotBubble } from "@/components/ui/mascot-bubble";
import { StatCard } from "@/components/ui/stat-card";
import { achievementArt, ACHIEVEMENTS } from "@/lib/achievements";
import {
  achievementLabel,
  previewRow,
  type AchievementView,
} from "@/lib/progress/achievements-view";

export const FIRST_ACHIEVEMENT_TEXT = "Sua primeira conquista vem ao concluir uma etapa.";
export const WORDS_LEARNED_HINT = "Palavras que você acertou em várias revisões seguidas.";

const NUMBER = new Intl.NumberFormat("pt-BR");

/** "Nível {n} · {xp} XP" + turma (perfil-configuracoes.md › Microcopy). Turma: link só na Onda 3. */
export function LevelLine({
  level,
  xp,
  className: groupName,
}: {
  level: number;
  xp: number;
  className: string | null;
}) {
  return (
    <div className="flex flex-col items-center gap-2">
      <p className="inline-flex items-center gap-2 type-body text-fg">
        <IllustratedIcon path="gamification/level-badge" size={40} />
        <span>
          Nível {level} · <span className="type-number-sm">{NUMBER.format(xp)}</span> XP
        </span>
      </p>
      <p className="inline-flex flex-wrap items-center justify-center gap-2 type-body-sm text-fg-muted">
        {groupName ? (
          <span className="text-fg">{groupName}</span>
        ) : (
          <>
            Sem turma · Entrar numa turma <ComingSoonBadge />
          </>
        )}
      </p>
    </div>
  );
}

/** 4 StatCards em `ul` (grade 2 × 2). */
export function ProfileStats({
  current,
  longest,
  wordsLearned,
  stagesCompleted,
}: {
  current: number;
  longest: number;
  wordsLearned: number | null;
  stagesCompleted: number | null;
}) {
  const items = [
    { key: "current", icon: "gamification/streak-flame", value: current, label: "dias seguidos" },
    { key: "longest", icon: "gamification/trophy", value: longest, label: "maior sequência" },
    {
      key: "words",
      icon: "features/vocabulary",
      value: wordsLearned,
      label: "palavras aprendidas",
      hint: WORDS_LEARNED_HINT,
    },
    {
      key: "stages",
      icon: "gamification/star",
      value: stagesCompleted,
      label: "etapas concluídas",
    },
  ] as const;
  return (
    <ul className="grid grid-cols-2 gap-3" aria-label="Estatísticas">
      {items.map((item) => (
        <li key={item.key} className="min-w-0">
          <StatCard
            icon={<IllustratedIcon path={item.icon} size={40} />}
            value={item.value === null ? "—" : NUMBER.format(item.value)}
            label={item.label}
            hint={"hint" in item ? item.hint : undefined}
            className="h-full"
          />
        </li>
      ))}
    </ul>
  );
}

/** Card "Conquistas {k}/10" + linha de 5 + "Ver todas" (não interativa: o detalhe fica em /perfil/conquistas). */
export function AchievementsPreview({ views }: { views: readonly AchievementView[] }) {
  const unlocked = views.filter((v) => v.unlocked).length;
  return (
    <Card aria-labelledby="perfil-conquistas" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex items-baseline gap-2">
          <CardTitle id="perfil-conquistas">Conquistas</CardTitle>
          <span className="type-number-sm text-fg-muted">
            <span aria-hidden="true">
              {unlocked}/{ACHIEVEMENTS.length}
            </span>
            <span className="sr-only">
              {unlocked} de {ACHIEVEMENTS.length} desbloqueadas
            </span>
          </span>
        </div>
        <Link
          href="/perfil/conquistas"
          className="inline-flex min-h-touch-target items-center gap-1 rounded-md px-1 type-label text-fg-link"
        >
          Ver todas
          <Icon name="chevron-right" />
        </Link>
      </div>
      <ul className="flex flex-wrap gap-2">
        {previewRow(views).map((view) => (
          <li key={view.code} className="relative">
            <BrandImage src={achievementArt(view.code, view.unlocked)} width={64} height={64} />
            {view.unlocked ? null : (
              <span className="absolute right-0 bottom-0 inline-flex rounded-sm bg-surface text-fg-muted">
                <Icon name="lock" />
              </span>
            )}
            <span className="sr-only">{achievementLabel(view)}</span>
          </li>
        ))}
      </ul>
      {unlocked === 0 ? (
        <MascotBubble pose="thinking">{FIRST_ACHIEVEMENT_TEXT}</MascotBubble>
      ) : null}
    </Card>
  );
}
