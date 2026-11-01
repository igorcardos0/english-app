// Disponibilidade dos jogos no hub (jogos/README.md › Tela: Hub Jogos): um jogo está disponível quando há ao menos uma
// etapa desbloqueada compatível com ele. Puro (Server Components e testes).
import type { GameSlug } from "@/games/engine/types";
import type { StudyLevel, StudyStage } from "@/lib/study/normalize";

export function isGameAvailable(levels: readonly StudyLevel[], slug: string): boolean {
  return levels.some((level) =>
    level.stages.some(
      (stage) => stage.unlocked && stage.compatibleGames.includes(slug as GameSlug),
    ),
  );
}

export type StageChoice = {
  id: string;
  /** "Etapa {M}" */
  label: string;
  title: string;
  disabled: boolean;
};

export type StageChoiceGroup = { id: string; legend: string; stages: StageChoice[] };

/** Etapas desbloqueadas agrupadas por nível; incompatíveis ficam desativadas. Níveis sem etapa liberada somem. */
export function stageChoices(levels: readonly StudyLevel[], slug: string): StageChoiceGroup[] {
  return levels
    .map((level) => ({
      id: level.id,
      legend: `Nível ${level.position} · ${level.title}`,
      stages: level.stages
        .filter((stage) => stage.unlocked)
        .map((stage) => ({
          id: stage.id,
          label: `Etapa ${stage.position}`,
          title: stage.title,
          disabled: !stage.compatibleGames.includes(slug as GameSlug),
        })),
    }))
    .filter((group) => group.stages.length > 0);
}

/** Etapa pré-selecionada: a atual (1ª desbloqueada não concluída) se compatível; senão a última compatível liberada. */
export function defaultStageId(levels: readonly StudyLevel[], slug: string): string | null {
  const unlocked: StudyStage[] = levels.flatMap((level) => level.stages.filter((s) => s.unlocked));
  const compatible = unlocked.filter((s) => s.compatibleGames.includes(slug as GameSlug));
  const current = unlocked.find((s) => !s.completed);
  if (current && compatible.includes(current)) return current.id;
  return compatible.at(-1)?.id ?? null;
}
