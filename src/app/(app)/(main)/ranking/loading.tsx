import { RankingSkeleton } from "@/components/ranking/ranking-frame";
import { SkeletonBlock } from "@/components/ui/skeleton";

/** Carregando o Ranking (ranking-turmas.md › Estados): título, filtros, pódio e 6 linhas. */
export default function RankingLoading() {
  return (
    <div className="flex flex-col gap-(--bt-space-stack-md)">
      <SkeletonBlock className="h-9 w-1/3" />
      <SkeletonBlock className="h-touch-target w-full rounded-pill" />
      <SkeletonBlock className="h-touch-target w-full rounded-pill" />
      <RankingSkeleton />
    </div>
  );
}
