import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { IllustratedIcon } from "@/components/ui/brand-image";
import { Icon } from "@/components/ui/icon";
import type { GameSlug } from "@/games/engine/types";
import { gameBySlug, gameName } from "@/lib/games";
import { cn } from "@/lib/utils/cn";

export type StageGameState = "todo" | "next" | "done";

/** Próximo jogo sugerido ainda não feito (ordem do sorteio). */
export function nextStageGame(
  suggested: readonly GameSlug[],
  completed: readonly GameSlug[],
): GameSlug | null {
  return suggested.find((s) => !completed.includes(s)) ?? null;
}

export function stageGameState(
  slug: GameSlug,
  completed: readonly GameSlug[],
  next: GameSlug | null,
): StageGameState {
  if (completed.includes(slug)) return "done";
  return slug === next ? "next" : "todo";
}

/** GameCard da etapa (componentes.md › GameCard, estados todo/next/done): o card todo é um link. */
export function StageGameCard({
  stageId,
  slug,
  state,
}: {
  stageId: string;
  slug: GameSlug;
  state: StageGameState;
}) {
  const name = gameName(slug);
  const description = gameBySlug(slug)?.description ?? "";
  // Nome acessível = o texto visível do card, inclusive o estado (sem aria-label: WCAG 2.5.3 Label in Name).
  return (
    <li>
      <Link
        href={`/estudar/etapa/${stageId}/jogar/${slug}`}
        className={cn(
          "flex min-h-touch-target-comfortable items-center gap-3 rounded-(--bt-card-radius) border-hairline border-(--bt-card-border) bg-(--bt-card-bg) p-3 text-fg no-underline shadow-(--bt-card-shadow) transition-colors duration-(--bt-duration-fast) hover:bg-surface-raised",
          state === "next" && "border-line-brand bg-brand-subtle",
          state === "done" && "bg-success-subtle",
        )}
      >
        <IllustratedIcon path={`games/game-${slug}`} size={64} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="type-title">{name}</span>
          <span className="type-body-sm text-fg-muted">{description}</span>
        </span>
        {state === "done" ? (
          <span className="inline-flex shrink-0 items-center gap-1 type-body-sm font-bold text-fg-success">
            <Icon name="check" />
            Concluído
          </span>
        ) : state === "next" ? (
          <span className="shrink-0">
            <Badge variant="brand">Próximo</Badge>
          </span>
        ) : (
          <Icon name="chevron-right" className="shrink-0 text-fg-muted" />
        )}
      </Link>
    </li>
  );
}
