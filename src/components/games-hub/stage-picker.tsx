"use client";

import { useState, useSyncExternalStore } from "react";

import { Button, ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { RadioGroup } from "@/components/ui/radio-group";

import type { StageChoiceGroup } from "./availability";

export const NO_WORDS_TEXT = "Sem palavras para este jogo";
const STORAGE_PREFIX = "bt-jogos-etapa:";

function readRemembered(slug: string): string | null {
  try {
    return window.localStorage.getItem(STORAGE_PREFIX + slug);
  } catch {
    return null; // modo privado / armazenamento bloqueado
  }
}

function remember(slug: string, stageId: string): void {
  try {
    window.localStorage.setItem(STORAGE_PREFIX + slug, stageId);
  } catch {
    // preferência de conveniência: sem armazenamento, só não lembra
  }
}

const noopSubscribe = () => () => undefined;

/**
 * Escolher etapa (`/jogos/[slug]`): RadioGroup por nível (setas movem entre todas as etapas — mesmo `name`), só etapas
 * desbloqueadas; incompatíveis desativadas com o motivo; a última usada neste jogo fica lembrada no aparelho.
 */
export function StagePicker({
  slug,
  groups,
  defaultStageId,
}: {
  slug: string;
  groups: readonly StageChoiceGroup[];
  defaultStageId: string | null;
}) {
  const enabled = new Set(
    groups.flatMap((g) => g.stages.filter((s) => !s.disabled).map((s) => s.id)),
  );
  // Lido depois da hidratação (o servidor não conhece o aparelho): sem divergência de HTML.
  const remembered = useSyncExternalStore(
    noopSubscribe,
    () => readRemembered(slug),
    () => null,
  );
  const [choice, setChoice] = useState<string | null>(null);
  const selected =
    [choice, remembered, defaultStageId].find((id): id is string => !!id && enabled.has(id)) ??
    null;

  return (
    <div className="flex flex-col gap-4">
      <div role="group" aria-labelledby="rotulo-etapa" className="flex flex-col gap-4">
        <p id="rotulo-etapa" className="type-h3 text-fg">
          Etapa
        </p>
        {groups.map((group) => (
          <RadioGroup
            key={group.id}
            name="etapa"
            legend={group.legend}
            value={selected ?? ""}
            onValueChange={setChoice}
            options={group.stages.map((stage) => ({
              value: stage.id,
              label: stage.label,
              description: stage.disabled ? (
                <span className="inline-flex items-center gap-1">
                  <Icon name="block" />
                  {NO_WORDS_TEXT}
                </span>
              ) : (
                stage.title
              ),
              disabled: stage.disabled,
            }))}
          />
        ))}
      </div>
      {selected ? (
        <ButtonLink
          href={`/jogos/${slug}/jogar?etapa=${encodeURIComponent(selected)}`}
          onClick={() => remember(slug, selected)}
          iconEnd="arrow-right"
          fullWidth
          prefetch={false}
        >
          Jogar
        </ButtonLink>
      ) : (
        <Button disabled fullWidth>
          Jogar
        </Button>
      )}
    </div>
  );
}
