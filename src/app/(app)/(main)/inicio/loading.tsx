import { Skeleton, SkeletonBlock } from "@/components/ui/skeleton";

/** Carregando o Início (inicio.md › Estados): a forma da tela — h1, StageCard, 2 cards quadrados e o card da turma. */
export default function HomeLoading() {
  return (
    <Skeleton label="Carregando seu resumo…">
      <SkeletonBlock className="h-9 w-2/3" />
      <SkeletonBlock className="h-5 w-1/2" />
      <SkeletonBlock className="h-44 w-full" />
      <div className="grid grid-cols-2 gap-3">
        <SkeletonBlock className="aspect-square w-full" />
        <SkeletonBlock className="aspect-square w-full" />
      </div>
      <SkeletonBlock className="h-28 w-full" />
    </Skeleton>
  );
}
