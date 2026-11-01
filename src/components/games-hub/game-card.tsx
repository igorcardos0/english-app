import Link from "next/link";

import { IllustratedIcon } from "@/components/ui/brand-image";
import { Icon } from "@/components/ui/icon";
import type { Game } from "@/lib/games";
import { cn } from "@/lib/utils/cn";

export const UNAVAILABLE_TEXT = "Desbloqueie mais etapas";

/**
 * GameCard do hub (jogos/README.md › Tela: Hub Jogos): link para escolher a etapa. `unavailable` continua focável e
 * explica o motivo no próprio nome ("… Indisponível: Desbloqueie mais etapas"). Ícone `size.icon-xl` com variante `-on-dark`.
 */
export function GameCard({ game, unavailable = false }: { game: Game; unavailable?: boolean }) {
  // Nome acessível = o texto visível do card (sem aria-label: WCAG 2.5.3 Label in Name).
  return (
    <Link
      href={`/jogos/${game.slug}`}
      data-unavailable={unavailable ? "" : undefined}
      className={cn(
        "flex h-full flex-col gap-2 rounded-(--bt-card-radius) border-hairline border-(--bt-card-border) bg-(--bt-card-bg) p-3 text-fg no-underline shadow-(--bt-card-shadow)",
        "transition-colors duration-(--bt-duration-fast) hover:bg-surface-raised focus-visible:focus-ring",
        unavailable && "bg-surface-sunken shadow-none",
      )}
    >
      <IllustratedIcon
        path={`games/game-${game.slug}`}
        size={64}
        className={cn(unavailable && "opacity-60")}
      />
      <span className="type-title text-fg">{game.name}</span>
      <span className="type-body-sm text-fg-muted">{game.description}</span>
      {unavailable ? (
        <span className="mt-auto inline-flex items-center gap-1 type-caption font-bold text-fg-muted">
          <Icon name="lock" />
          <span className="sr-only">Indisponível:</span>
          {UNAVAILABLE_TEXT}
        </span>
      ) : null}
    </Link>
  );
}
