import { Skeleton, SkeletonBlock } from "@/components/ui/skeleton";

/** Carregando "Entrar numa turma": balão do Bit, campo e botão. */
export default function JoinClassLoading() {
  return (
    <Skeleton label="Carregando…">
      <SkeletonBlock className="h-28 w-full" />
      <SkeletonBlock className="h-24 w-full" />
      <SkeletonBlock className="h-touch-target w-full" />
    </Skeleton>
  );
}
