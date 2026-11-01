import { Skeleton, SkeletonBlock } from "@/components/ui/skeleton";

/** Carregando a Minha turma (ranking-turmas.md › Estados): cabeçalho, 3 StatCards e 6 linhas. */
export default function MyClassLoading() {
  return (
    <Skeleton label="Carregando sua turma…">
      <div className="flex items-center gap-4">
        <SkeletonBlock className="size-avatar-md" />
        <SkeletonBlock className="h-8 w-1/2" />
      </div>
      <div className="grid grid-cols-3 gap-2">
        <SkeletonBlock className="h-32 w-full" />
        <SkeletonBlock className="h-32 w-full" />
        <SkeletonBlock className="h-32 w-full" />
      </div>
      {Array.from({ length: 6 }, (_, i) => (
        <SkeletonBlock key={i} className="h-16 w-full" />
      ))}
    </Skeleton>
  );
}
