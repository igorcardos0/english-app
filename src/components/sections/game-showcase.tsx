import { IllustratedIcon } from "@/components/ui/brand-image";
import { GAMES } from "@/lib/games";
import { cn } from "@/lib/utils/cn";

/**
 * Vitrine não interativa dos 12 jogos (GameCard compacto): ícone `size.icon-xl` (64, grade 1×) + nome.
 * Lista (`ul`) com o nome em texto; ícones decorativos (landing.md › Acessibilidade).
 */
export function GameShowcase({
  withDescriptions = false,
  className,
}: {
  withDescriptions?: boolean;
  className?: string;
}) {
  return (
    <ul
      className={cn(
        "grid gap-3",
        withDescriptions
          ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
          : "grid-cols-3 md:grid-cols-4 lg:grid-cols-6",
        className,
      )}
    >
      {GAMES.map((game) => (
        <li
          key={game.slug}
          className={cn(
            "flex rounded-(--bt-card-radius) border-hairline border-(--bt-card-border) bg-(--bt-card-bg) p-3 shadow-(--bt-card-shadow)",
            withDescriptions ? "items-center gap-4" : "flex-col items-center gap-2 text-center",
          )}
        >
          <IllustratedIcon path={`games/game-${game.slug}`} size={64} />
          <span className="flex min-w-0 flex-col gap-1">
            <span
              className={withDescriptions ? "type-title text-fg" : "type-body-sm font-bold text-fg"}
            >
              {game.name}
            </span>
            {withDescriptions ? (
              <span className="type-body-sm text-fg-muted">{game.description}</span>
            ) : null}
          </span>
        </li>
      ))}
    </ul>
  );
}
