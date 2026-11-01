import { Skeleton, SkeletonBlock } from "@/components/ui/skeleton";

/** Carregando a trilha (estudar.md › Estados): 2 cards + cabeçalho de nível + 6 círculos em zigue-zague. */
export default function StudyLoading() {
  const cols = [
    "col-start-1",
    "col-start-2",
    "col-start-3",
    "col-start-2",
    "col-start-1",
    "col-start-2",
  ];
  return (
    <Skeleton>
      <SkeletonBlock className="h-9 w-40" />
      <SkeletonBlock className="h-24 w-full" />
      <SkeletonBlock className="h-24 w-full" />
      <SkeletonBlock className="h-6 w-48" />
      <div className="flex flex-col gap-8">
        {cols.map((col, i) => (
          <div key={i} className="grid grid-cols-3 justify-items-center">
            <SkeletonBlock className={`${col} size-stage-node rounded-pill`} />
          </div>
        ))}
      </div>
    </Skeleton>
  );
}
