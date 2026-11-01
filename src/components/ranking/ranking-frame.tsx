"use client";

import { useRouter } from "next/navigation";
import { useOptimistic, useTransition, type ReactNode } from "react";

import { Skeleton, SkeletonBlock } from "@/components/ui/skeleton";
import {
  MODE_LABELS,
  PERIOD_LABELS,
  RANKING_MODES,
  RANKING_PERIODS,
  RANKING_TABS,
  rankingHref,
  TAB_LABELS,
  type RankingFilters,
} from "@/lib/ranking/filters";

import { SegmentedControl, type SegmentOption } from "./segmented-control";

/** Skeleton da lista (ranking-turmas.md › Carregando): pódio (3 blocos) + 6 linhas. */
export function RankingSkeleton() {
  return (
    <Skeleton label="Carregando o ranking…">
      <div className="grid grid-cols-3 items-end gap-2">
        <SkeletonBlock className="h-36 w-full" />
        <SkeletonBlock className="h-44 w-full" />
        <SkeletonBlock className="h-32 w-full" />
      </div>
      {Array.from({ length: 6 }, (_, i) => (
        <SkeletonBlock key={i} className="h-16 w-full" />
      ))}
    </Skeleton>
  );
}

/**
 * Filtros do ranking (3 SegmentedControls) + área de resultado. Única folha cliente da página: troca de filtro vira
 * `router.push` numa transição — os filtros continuam interativos e só a lista vira Skeleton (ranking-turmas.md).
 * A seleção aparece na hora (`useOptimistic`). `caption` (período) e `children` (pódio/lista) vêm do servidor.
 */
export function RankingFrame({
  filters,
  caption,
  children,
}: {
  filters: RankingFilters;
  caption: ReactNode;
  children: ReactNode;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [shown, setShown] = useOptimistic(filters);

  function go(patch: Partial<RankingFilters>) {
    const next = { ...shown, ...patch };
    if (next.tab === "pessoas") next.mode = "soma";
    startTransition(() => {
      setShown(next);
      router.push(rankingHref(next), { scroll: false });
    });
  }

  const tabOptions: SegmentOption<RankingFilters["tab"]>[] = RANKING_TABS.map((tab) => ({
    value: tab,
    label: TAB_LABELS[tab],
    glyph: tab === "pessoas" ? "user" : "users",
    href: rankingHref(shown, { tab, mode: "soma" }),
  }));
  const periodOptions: SegmentOption<RankingFilters["period"]>[] = RANKING_PERIODS.map(
    (period) => ({
      value: period,
      label: PERIOD_LABELS[period],
      href: rankingHref(shown, { period }),
    }),
  );
  const modeOptions: SegmentOption<RankingFilters["mode"]>[] = RANKING_MODES.map((mode) => ({
    value: mode,
    label: MODE_LABELS[mode],
    href: rankingHref(shown, { mode }),
  }));

  return (
    <div className="flex flex-col gap-(--bt-space-stack-md)">
      <div className="flex flex-col gap-2">
        <SegmentedControl
          label="Ranking de"
          options={tabOptions}
          value={shown.tab}
          onSelect={(option) => go({ tab: option.value })}
        />
        <SegmentedControl
          label="Período"
          options={periodOptions}
          value={shown.period}
          onSelect={(option) => go({ period: option.value })}
        />
        {shown.tab === "turmas" ? (
          <SegmentedControl
            label="Como somar o XP da turma"
            options={modeOptions}
            value={shown.mode}
            onSelect={(option) => go({ mode: option.value })}
          />
        ) : null}
        <p className="type-caption text-fg-muted">{caption}</p>
      </div>
      <div aria-busy={pending || undefined} className="flex flex-col gap-(--bt-space-stack-md)">
        {pending ? <RankingSkeleton /> : children}
      </div>
    </div>
  );
}
