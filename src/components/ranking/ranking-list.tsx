import Link from "next/link";
import type { ReactNode } from "react";

import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { IllustratedIcon } from "@/components/ui/brand-image";
import { Emblem } from "@/components/ui/emblem";
import {
  formatXp,
  ordinal,
  rankingRowLabel,
  xpText,
  type RankingEntry,
} from "@/lib/ranking/format";
import { cn } from "@/lib/utils/cn";

export type RankingScope = "people" | "classes";

type RowContext = {
  scope: RankingScope;
  /** Modo média por aluno (só turmas). */
  average: boolean;
  tied: ReadonlySet<number>;
};

/** Destino da linha de pessoa: o próprio → /perfil; outro → perfil público. Turmas não têm página pública. */
export function personHref(entry: RankingEntry): string {
  return entry.isMe ? "/perfil" : `/u/${encodeURIComponent(entry.id)}`;
}

function EntryArt({
  entry,
  scope,
  size,
}: {
  entry: RankingEntry;
  scope: RankingScope;
  size: "sm" | "md";
}) {
  return scope === "people" ? (
    <Avatar avatarKey={entry.avatarKey} size={size} />
  ) : (
    <Emblem symbol={entry.emblemSymbol} color={entry.emblemColor} size={size} />
  );
}

const MEDALS: Readonly<Record<number, string>> = {
  1: "gamification/medal-gold",
  2: "gamification/medal-silver",
  3: "gamification/medal-bronze",
};

/** Conteúdo da linha com o rótulo acessível em texto (sr-only) e a parte visual oculta ao leitor (sem aria-label). */
function RowBody({ entry, ctx }: { entry: RankingEntry; ctx: RowContext }) {
  const tied = entry.rank !== null && ctx.tied.has(entry.rank);
  const label = rankingRowLabel(entry, { scope: ctx.scope, average: ctx.average, tied });
  const medal = entry.rank ? MEDALS[entry.rank] : undefined;
  return (
    <>
      <span className="sr-only">{label}</span>
      <span aria-hidden="true" className="flex min-w-0 flex-1 items-center gap-3">
        <span className="flex w-10 shrink-0 flex-col items-center justify-center text-center">
          {medal ? <IllustratedIcon path={medal} size={40} /> : null}
          <span className={cn("type-number text-fg", medal && "sr-only")}>
            {entry.rank ? ordinal(entry.rank) : "—"}
          </span>
        </span>
        <EntryArt entry={entry} scope={ctx.scope} size="sm" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="flex min-w-0 items-center gap-2">
            <span className="truncate type-body font-bold text-fg">{entry.name}</span>
            {entry.isMe ? (
              <Badge variant="brand">{ctx.scope === "people" ? "você" : "sua turma"}</Badge>
            ) : null}
          </span>
          {ctx.scope === "classes" && entry.members !== null ? (
            <span className="type-caption text-fg-muted">
              {entry.members} {entry.members === 1 ? "aluno" : "alunos"}
            </span>
          ) : null}
          {entry.rank === null ? (
            <span className="type-caption text-fg-muted">Sem pontos neste período</span>
          ) : null}
        </span>
        <span className="shrink-0 type-number-sm text-fg-brand">
          {xpText(entry.xp, ctx.average)}
        </span>
      </span>
    </>
  );
}

const ROW =
  "flex min-h-touch-target-comfortable w-full items-center gap-3 rounded-md border-pixel px-3 py-2";

/** RankingRow (componentes.md): `default`, `me` (destaque) e `pinned` (fixa acima da BottomNav). */
export function RankingRow({
  entry,
  ctx,
  variant = "default",
}: {
  entry: RankingEntry;
  ctx: RowContext;
  variant?: "default" | "pinned";
}) {
  const highlight = entry.isMe;
  const box = cn(
    ROW,
    highlight ? "border-line-brand bg-brand-subtle" : "border-transparent bg-surface",
    variant === "pinned" && "shadow-pixel-sm",
  );
  if (ctx.scope === "people") {
    return (
      <Link
        href={personHref(entry)}
        prefetch={false}
        className={cn(box, "hover:bg-surface-raised")}
      >
        <RowBody entry={entry} ctx={ctx} />
      </Link>
    );
  }
  return (
    <div className={box}>
      <RowBody entry={entry} ctx={ctx} />
    </div>
  );
}

/** Lista a partir do 4º (`ol start=4`; posições 1–3 ficam só no pódio). */
export function RankingList({
  entries,
  ctx,
  start,
  label,
  footer,
}: {
  entries: readonly RankingEntry[];
  ctx: RowContext;
  start: number;
  label: string;
  footer?: ReactNode;
}) {
  if (entries.length === 0) return footer ? <>{footer}</> : null;
  return (
    <div className="flex flex-col gap-2">
      <ol start={start} aria-label={label} className="flex flex-col gap-1">
        {entries.map((entry) => (
          <li key={entry.id}>
            <RankingRow entry={entry} ctx={ctx} />
          </li>
        ))}
      </ol>
      {footer}
    </div>
  );
}

/**
 * Linha "você"/"sua turma" fixa no rodapé (acima da BottomNav) quando está fora do topo exibido.
 * `position: fixed` (como a BottomNav), não `sticky`: uma faixa sticky no fluxo cobre parte das linhas da lista e o
 * axe acusa `target-size` (WCAG 2.5.8, serious) conforme o tamanho da lista. O espaçador invisível, do mesmo tamanho
 * da linha e fora da árvore de acessibilidade, deixa a última linha da lista rolar até ficar acima da faixa.
 */
export function PinnedRow({ entry, ctx }: { entry: RankingEntry; ctx: RowContext }) {
  return (
    <>
      <div aria-hidden="true" className={cn(ROW, "invisible border-transparent")}>
        <RowBody entry={entry} ctx={ctx} />
      </div>
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--bt-size-bottom-nav)+env(safe-area-inset-bottom)+var(--bt-space-2))] z-(--bt-z-raised) lg:bottom-4 lg:pl-side-rail">
        <div className="pointer-events-auto mx-auto w-full max-w-app px-gutter">
          <RankingRow entry={entry} ctx={ctx} variant="pinned" />
        </div>
      </div>
    </>
  );
}

const PODIUM_STYLE: Readonly<Record<number, { block: string; order: string; height: string }>> = {
  1: { block: "bg-(--bt-podium-gold)", order: "order-2", height: "h-(--bt-space-16)" },
  2: { block: "bg-(--bt-podium-silver)", order: "order-1", height: "h-(--bt-space-12)" },
  3: { block: "bg-(--bt-podium-bronze)", order: "order-3", height: "h-(--bt-space-10)" },
};

/**
 * Podium (componentes.md): `ol` com 1º, 2º, 3º na ordem do DOM e reordenação visual 2º | 1º | 3º por CSS.
 * Lugares vazios (menos de 3 no período): bloco `surface-sunken` com "—".
 */
export function Podium({
  entries,
  ctx,
  confetti,
}: {
  entries: readonly RankingEntry[];
  ctx: RowContext;
  /** Confete sobre o 1º (cliente, uma vez por período). */
  confetti?: ReactNode;
}) {
  const places = [1, 2, 3] as const;
  return (
    <ol aria-label="Pódio" className="grid grid-cols-3 items-end gap-2">
      {places.map((place, index) => {
        const entry = entries[index];
        const style = PODIUM_STYLE[place]!;
        if (!entry) {
          return (
            <li key={place} className={cn("flex flex-col items-center gap-2", style.order)}>
              <span className="sr-only">{ordinal(place)} lugar vazio</span>
              <span
                aria-hidden="true"
                className={cn(
                  "flex w-full items-center justify-center rounded-t-md bg-surface-sunken type-number text-fg-muted",
                  style.height,
                )}
              >
                —
              </span>
            </li>
          );
        }
        const tied = entry.rank !== null && ctx.tied.has(entry.rank);
        const label = rankingRowLabel(entry, { scope: ctx.scope, average: ctx.average, tied });
        const visual = (
          <>
            <span className="sr-only">{label}</span>
            <span aria-hidden="true" className="flex w-full flex-col items-center gap-1">
              <span className="relative flex justify-center">
                {place === 1 ? confetti : null}
                <EntryArt entry={entry} scope={ctx.scope} size={place === 1 ? "md" : "sm"} />
              </span>
              <span className="flex max-w-full items-center gap-1">
                <span className="truncate type-body-sm font-bold text-fg">{entry.name}</span>
              </span>
              {entry.isMe ? (
                <Badge variant="brand">{ctx.scope === "people" ? "você" : "sua turma"}</Badge>
              ) : null}
              <span className="type-number-sm text-fg-brand">
                {ctx.average ? `${formatXp(entry.xp)} XP/aluno` : formatXp(entry.xp)}
              </span>
              <span
                className={cn(
                  "flex w-full flex-col items-center justify-start gap-0.5 rounded-t-md pt-1 text-fg-on-brand",
                  style.block,
                  style.height,
                )}
              >
                <IllustratedIcon path={MEDALS[place]!} size={40} />
              </span>
            </span>
          </>
        );
        return (
          <li key={entry.id} className={cn("flex min-w-0 flex-col items-center", style.order)}>
            {ctx.scope === "people" ? (
              <Link
                href={personHref(entry)}
                prefetch={false}
                className="flex w-full min-w-0 flex-col items-center rounded-md hover:bg-surface-raised"
              >
                {visual}
              </Link>
            ) : (
              <div className="flex w-full min-w-0 flex-col items-center">{visual}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
