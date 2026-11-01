import { Skeleton, SkeletonBlock } from "@/components/ui/skeleton";

/** Carregando as conquistas: 10 quadrados. */
export default function AchievementsLoading() {
  return (
    <Skeleton label="Carregando suas conquistas…">
      <SkeletonBlock className="h-5 w-1/2" />
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
        {Array.from({ length: 10 }, (_, i) => (
          <SkeletonBlock key={i} className="aspect-square w-full" />
        ))}
      </div>
    </Skeleton>
  );
}
