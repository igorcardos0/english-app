import { Skeleton, SkeletonBlock } from "@/components/ui/skeleton";

/** Carregando o hub (jogos/README.md › Estados): título + 12 cards na mesma grade (sem CLS na troca). */
export default function GamesLoading() {
  return (
    <Skeleton>
      <SkeletonBlock className="h-9 w-32" />
      <SkeletonBlock className="h-5 w-72 max-w-full" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 12 }, (_, i) => (
          <SkeletonBlock key={i} className="h-44 w-full" />
        ))}
      </div>
    </Skeleton>
  );
}
