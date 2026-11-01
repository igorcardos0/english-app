"use client";

import { useState, useSyncExternalStore } from "react";

import { IllustratedIcon } from "@/components/ui/brand-image";
import { ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { readReviewGame, writeReviewGame } from "@/games/engine/storage";

type ReviewGame = "quick-quiz" | "match-pairs";

const subscribeNothing = () => () => {};

/**
 * Escolha do jogo da revisão (estudar.md › Revisão): Quiz relâmpago ou Ligar pares (só com ≥ 4 vencidas, motivo ligado
 * por aria-describedby). A escolha fica lembrada no aparelho. Botão "Revisar agora ({k} palavras)".
 */
export function ReviewChooser({
  dueCount,
  sessionWords,
}: {
  dueCount: number;
  sessionWords: number;
}) {
  const matchAllowed = dueCount >= 4;
  // Escolha lembrada no aparelho (localStorage); no servidor, o padrão é o Quiz relâmpago.
  const saved = useSyncExternalStore(subscribeNothing, readReviewGame, () => null);
  const [picked, setPicked] = useState<ReviewGame | null>(null);
  const preferred = picked ?? saved ?? "quick-quiz";
  const game: ReviewGame = preferred === "match-pairs" && !matchAllowed ? "quick-quiz" : preferred;

  function choose(value: ReviewGame) {
    setPicked(value);
    writeReviewGame(value);
  }

  const options: { value: ReviewGame; label: string; disabled: boolean }[] = [
    { value: "quick-quiz", label: "Quiz relâmpago", disabled: false },
    { value: "match-pairs", label: "Ligar pares", disabled: !matchAllowed },
  ];

  return (
    <div className="flex flex-col gap-4">
      <fieldset className="min-w-0">
        <legend className="mb-2 type-label text-fg">Escolha o jogo:</legend>
        <div className="grid gap-2">
          {options.map((o) => (
            <label
              key={o.value}
              className="group relative flex min-h-touch-target-comfortable cursor-pointer items-center gap-3 rounded-md border-pixel border-default bg-surface px-4 py-3 hover:bg-surface-raised has-[:checked]:border-line-brand has-[:checked]:bg-brand-subtle has-[:disabled]:cursor-not-allowed has-[:disabled]:bg-disabled has-[:disabled]:text-fg-disabled has-[:focus-visible]:focus-ring"
            >
              <input
                type="radio"
                name="jogo-revisao"
                value={o.value}
                className="sr-only"
                checked={game === o.value}
                disabled={o.disabled}
                aria-describedby={o.disabled ? "ligar-pares-motivo" : undefined}
                onChange={() => choose(o.value)}
              />
              <IllustratedIcon path={`games/game-${o.value}`} size={64} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="type-body font-extrabold">{o.label}</span>
                {o.disabled ? (
                  <span id="ligar-pares-motivo" className="type-body-sm text-fg-muted">
                    Ligar pares precisa de pelo menos 4 palavras.
                  </span>
                ) : null}
              </span>
              <span
                aria-hidden="true"
                className="invisible text-fg-brand group-has-[:checked]:visible"
              >
                <Icon name="check" />
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <ButtonLink href={`/revisao/jogar?jogo=${game}`} fullWidth>
        {`Revisar agora (${sessionWords} ${sessionWords === 1 ? "palavra" : "palavras"})`}
      </ButtonLink>
    </div>
  );
}
