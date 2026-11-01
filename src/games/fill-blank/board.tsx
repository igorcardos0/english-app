"use client";

import { useId, useRef, type KeyboardEvent } from "react";

import { OptionGrid, optionIndexFromKey } from "@/components/games/option-grid";
import { RevealAnswer } from "@/components/games/reveal-answer";
import type { GameBoardProps } from "@/games/engine/types";
import { isTypingTarget, optionStates } from "@/lib/games/board-helpers";
import { livesText } from "@/lib/games/round-helpers";
import { useItemFlow } from "@/lib/games/use-item-flow";
import { cn } from "@/lib/utils/cn";

import type { BlankSentence, FillBlankData } from "./logic";

export const FILL_IDLE_SAY = "Qual palavra completa a frase?";

/** Tabuleiro do Complete a frase (fill-blank.md › Layout, Feedback e Acessibilidade). */
export function FillBlankBoard({
  round,
  api,
  inactive,
  lives,
  reducedMotion,
}: GameBoardProps<FillBlankData>) {
  const promptId = useId();
  const blankRef = useRef<HTMLSpanElement | null>(null);
  const { setPrompt, ...flow } = useItemFlow({
    itemIds: round.items.map((item) => item.id),
    api,
    inactive,
    idleSay: FILL_IDLE_SAY,
  });
  const sentence = round.data.sentences[flow.index] as BlankSentence;
  const item = round.items[flow.index];
  const locked = inactive || flow.outcome !== null;
  if (!item) return null;

  const widest = Math.max(...sentence.options.map((o) => o.length), sentence.answerText.length);

  const choose = (index: number) => {
    if (locked) return;
    const correct = index === sentence.answerIndex;
    const anchor = blankRef.current;
    flow.resolve(
      correct,
      index,
      correct
        ? { announce: `Certo! ${sentence.en}`, anchor }
        : {
            answer: sentence.answerText,
            announce: `Errado. A resposta é ${sentence.answerText}: ${sentence.en} ${livesText(lives - 1)}.`,
            anchor,
          },
    );
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (inactive || isTypingTarget(event.target)) return;
    const index = optionIndexFromKey(event, sentence.options.length);
    if (index !== null) {
      event.preventDefault();
      choose(index);
    }
  };

  const filled = flow.outcome !== null;

  return (
    <div className="flex flex-col gap-4" onKeyDown={onKeyDown}>
      <section className="rounded-(--bt-card-radius) border-hairline border-(--bt-card-border) bg-(--bt-card-bg) p-(--bt-card-padding) shadow-(--bt-card-shadow)">
        <p
          id={promptId}
          ref={setPrompt}
          tabIndex={-1}
          lang="en"
          className="rounded-md type-h3 break-words text-fg focus-visible:focus-ring"
        >
          {sentence.before}
          <span
            ref={blankRef}
            style={{ minWidth: `${widest + 1}ch` }}
            className={cn(
              "mx-0.5 inline-block rounded-sm border-b-(length:--bt-border-width-pixel) border-dashed border-strong px-1 text-center align-baseline",
              filled && "border-solid text-fg-success",
            )}
          >
            {filled ? (
              sentence.answerText
            ) : (
              <>
                <span aria-hidden="true">&nbsp;</span>
                <span className="sr-only" lang="pt-BR">
                  , lacuna,
                </span>
              </>
            )}
          </span>
          {sentence.after}
        </p>
        <p className="mt-3 type-body text-fg-muted">{sentence.pt}</p>
      </section>

      <OptionGrid
        labelledBy={promptId}
        layout="grid"
        options={sentence.options.map((label, index) => ({
          label,
          lang: "en",
          state: optionStates(flow.outcome, sentence.answerIndex, sentence.options.length)[index],
        }))}
        chosen={flow.outcome?.choice ?? null}
        locked={locked}
        reducedMotion={reducedMotion}
        onChoose={choose}
      />

      {flow.outcome && !flow.outcome.correct ? (
        <RevealAnswer
          answer={sentence.answerText}
          onNext={flow.next}
          onReport={() => api.openReport([item.id])}
        />
      ) : null}
    </div>
  );
}
