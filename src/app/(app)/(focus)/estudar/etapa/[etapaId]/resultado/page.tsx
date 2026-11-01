import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { StageResultView } from "@/components/study/stage-result-view";
import { getStageContent, getStageResultRebuild, getStudyPath } from "@/lib/study/queries";

export const metadata: Metadata = { title: "Etapa concluída" };

type Params = { etapaId: string };

/**
 * Resultado da etapa (modo foco). Sem etapa concluída (URL direta) → volta para a etapa.
 * Os números vêm dos payloads guardados no aparelho; o servidor manda a reconstrução para o caso de recarga.
 */
export default async function StageResultPage({ params }: { params: Promise<Params> }) {
  const { etapaId } = await params;
  const [res, path, rebuild] = await Promise.all([
    getStageContent(etapaId),
    getStudyPath(),
    getStageResultRebuild(etapaId),
  ]);
  if (!res.ok) redirect("/estudar");
  if (!res.stage.progress.completed) redirect(`/estudar/etapa/${etapaId}`);

  const order = path.ok
    ? path.levels.flatMap((l) => l.stages.map((s) => ({ ...s, levelPosition: l.position })))
    : [];
  const index = order.findIndex((s) => s.id === etapaId);
  const nextStage = index >= 0 ? order[index + 1] : undefined;

  return (
    <StageResultView
      stageId={etapaId}
      stagePosition={res.stage.stage.position}
      levelPosition={res.stage.level.position}
      wordCount={res.stage.words.length}
      next={
        nextStage
          ? {
              id: nextStage.id,
              position: nextStage.position,
              levelPosition: nextStage.levelPosition,
            }
          : null
      }
      rebuild={rebuild}
    />
  );
}
