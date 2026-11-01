"use client";

import { useId, useRef, type KeyboardEvent } from "react";

import { OptionGrid, optionIndexFromKey } from "@/components/games/option-grid";
import { RevealAnswer } from "@/components/games/reveal-answer";
import { Icon } from "@/components/ui/icon";
import type { GameBoardProps } from "@/games/engine/types";
import { isTypingTarget, optionStates } from "@/lib/games/board-helpers";
import { livesText } from "@/lib/games/round-helpers";
import { useItemFlow } from "@/lib/games/use-item-flow";

import type { Statement, TrueFalseData } from "./logic";

export const TRUE_FALSE_IDLE_SAY = "Verdadeiro ou falso?";

const OPTION_LABELS = [
  { glyph: "check", text: "Verdadeiro" },
  { glyph: "close", text: "Falso" },
] as const;

/** V/1 = Verdadeiro, F/2 = Falso (true-false.md › Interação). */
function choiceFromKey(event: KeyboardEvent<HTMLElement>): number | null {
  const digit = optionIndexFromKey(event, 2);
  if (digit !== null) return digit;
  if (event.altKey || event.ctrlKey || event.metaKey) return null;
  const key = event.key.toLowerCase();
  if (key === "v") return 0;
  if (key === "f") return 1;
  return null;
}

/** Tabuleiro do Verdadeiro ou falso (true-false.md › Layout e Feedback). */
export function TrueFalseBoard({
  round,
  api,
  inactive,
  lives,
  reducedMotion,
}: GameBoardProps<TrueFalseData>) {
  const promptId = useId();
  const cardRef = useRef<HTMLElement | null>(null);
  const { setPrompt, ...flow } = useItemFlow({
    itemIds: round.items.map((item) => item.id),
    api,
    inactive,
    idleSay: TRUE_FALSE_IDLE_SAY,
  });
  const statement = round.data.statements[flow.index] as Statement;
  const item = round.items[flow.index];
  const answerIndex = statement.isTrue ? 0 : 1;
  const locked = inactive || flow.outcome !== null;
  if (!item) return null;

  const choose = (index: number) => {
    if (locked) return;
    const correct = index === answerIndex;
    const anchor = cardRef.current;
    flow.resolve(
      correct,
      index,
      correct
        ? { announce: `Certo! ${statement.en} significa ${statement.correctPt}.`, anchor }
        : {
            answer: statement.correctPt,
            announce: `Errado. ${statement.en} significa ${statement.correctPt}. ${livesText(lives - 1)}.`,
            anchor,
          },
    );
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (inactive || isTypingTarget(event.target)) return;
    const index = choiceFromKey(event);
    if (index !== null) {
      event.preventDefault();
      choose(index);
    }
  };

  const states = optionStates(flow.outcome, answerIndex, 2);

  return (
    <div className="flex flex-col gap-4" onKeyDown={onKeyDown}>
      <section
        ref={(el) => {
          cardRef.current = el;
        }}
        className="rounded-(--bt-card-radius) border-hairline border-(--bt-card-border) bg-(--bt-card-bg) p-(--bt-card-padding) shadow-(--bt-card-shadow)"
      >
        <p
          id={promptId}
          ref={setPrompt}
          tabIndex={-1}
          className="flex flex-col items-center gap-1 rounded-md text-center focus-visible:focus-ring"
        >
          <span lang="en" className="type-display break-words text-fg">
            {statement.en}
          </span>{" "}
          <span className="type-body text-fg-muted">significa</span>{" "}
          <span className="type-h2 break-words text-fg">{statement.shownPt}</span>
          <span className="sr-only">. Verdadeiro ou falso?</span>
        </p>
        {flow.outcome && !flow.outcome.correct ? (
          <p className="mt-3 text-center type-body text-fg">
            <span lang="en">{statement.en}</span> significa{" "}
            <strong className="text-fg-success">{statement.correctPt}</strong>.
          </p>
        ) : null}
      </section>

      <OptionGrid
        labelledBy={promptId}
        layout="row"
        showNumbers={false}
        options={OPTION_LABELS.map((option, index) => ({
          label: (
            <span className="inline-flex items-center gap-2">
              <Icon name={option.glyph} />
              {option.text}
            </span>
          ),
          state: states[index],
        }))}
        chosen={flow.outcome?.choice ?? null}
        locked={locked}
        reducedMotion={reducedMotion}
        onChoose={choose}
      />

      {flow.outcome && !flow.outcome.correct ? (
        <RevealAnswer
          answer={statement.correctPt}
          lang="pt"
          onNext={flow.next}
          onReport={() => api.openReport([item.id])}
        />
      ) : null}
    </div>
  );
}
