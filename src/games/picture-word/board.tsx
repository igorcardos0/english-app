"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";

import { OptionGrid, optionIndexFromKey } from "@/components/games/option-grid";
import { RevealAnswer } from "@/components/games/reveal-answer";
import { Button } from "@/components/ui/button";
import { EmojiImage } from "@/components/ui/emoji-image";
import type { GameBoardProps } from "@/games/engine/types";
import { isTypingTarget, optionStates } from "@/lib/games/board-helpers";
import { livesText } from "@/lib/games/round-helpers";
import { useItemFlow } from "@/lib/games/use-item-flow";

import type { Picture, PictureWordData } from "./logic";

export const PICTURE_IDLE_SAY = "Que palavra é essa em inglês?";

/** Tabuleiro do Imagem → palavra (picture-word.md › Layout, Feedback e Acessibilidade). */
export function PictureWordBoard({
  round,
  api,
  inactive,
  lives,
  reducedMotion,
}: GameBoardProps<PictureWordData>) {
  const promptId = useId();
  const imageRef = useRef<HTMLElement | null>(null);
  const [hintsLeft, setHintsLeft] = useState(round.data.hints);
  const [hintFor, setHintFor] = useState<string | null>(null);
  const { setPrompt, ...flow } = useItemFlow({
    itemIds: round.items.map((item) => item.id),
    api,
    inactive,
    idleSay: PICTURE_IDLE_SAY,
  });
  const picture = round.data.pictures[flow.index] as Picture;
  const item = round.items[flow.index];
  const locked = inactive || flow.outcome !== null;
  if (!item) return null;

  const hintShown = hintFor === picture.itemId;
  const canHint = !locked && !hintShown && hintsLeft > 0;

  const showHint = () => {
    if (!canHint) return;
    setHintsLeft((n) => n - 1);
    setHintFor(picture.itemId);
    api.hintUsed();
    api.say("hint", `Uma ajudinha: em português é ${picture.pt}.`);
    api.announce(`Em português: ${picture.pt}.`);
  };

  const choose = (index: number) => {
    if (locked) return;
    const correct = index === picture.answerIndex;
    const anchor = imageRef.current;
    flow.resolve(
      correct,
      index,
      correct
        ? { announce: `Certo! ${picture.en}, ${picture.pt}.`, anchor }
        : {
            answer: picture.en,
            announce: `Errado. A resposta é ${picture.en}, ${picture.pt}. ${livesText(lives - 1)}.`,
            anchor,
          },
    );
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (inactive || isTypingTarget(event.target)) return;
    if (!event.altKey && !event.ctrlKey && !event.metaKey && event.key.toLowerCase() === "p") {
      event.preventDefault();
      showHint();
      return;
    }
    const index = optionIndexFromKey(event, picture.options.length);
    if (index !== null) {
      event.preventDefault();
      choose(index);
    }
  };

  return (
    <div className="flex flex-col gap-4" onKeyDown={onKeyDown}>
      <section className="flex flex-col items-center gap-3">
        <figure
          id={promptId}
          ref={(el) => {
            setPrompt(el);
            imageRef.current = el;
          }}
          tabIndex={-1}
          className="flex size-[calc(var(--bt-size-art-md)+var(--bt-space-8))] items-center justify-center rounded-(--bt-card-radius) border-hairline border-(--bt-card-border) bg-(--bt-card-bg) shadow-(--bt-card-shadow) focus-visible:focus-ring"
        >
          <EmojiImage
            key={picture.emoji}
            code={picture.emoji}
            label={`Imagem: ${picture.pt}`}
            size="xl"
          />
          <figcaption className="sr-only">. Que palavra é essa em inglês?</figcaption>
        </figure>

        <p className="min-h-touch-target text-center type-body text-fg" aria-live="off">
          {flow.outcome ? (
            <>
              <span lang="en" className="font-extrabold">
                {picture.en}
              </span>{" "}
              — {picture.pt}
            </>
          ) : hintShown ? (
            <span className="font-extrabold">{picture.pt}</span>
          ) : null}
        </p>

        <Button
          variant="ghost"
          iconStart="eye"
          onClick={showHint}
          disabled={!canHint}
          aria-keyshortcuts="P"
        >
          {hintsLeft > 0 ? `Ver em português (${hintsLeft})` : "Sem dicas"}
        </Button>
      </section>

      <OptionGrid
        labelledBy={promptId}
        layout="grid"
        options={picture.options.map((label, index) => ({
          label,
          lang: "en",
          state: optionStates(flow.outcome, picture.answerIndex, picture.options.length)[index],
        }))}
        chosen={flow.outcome?.choice ?? null}
        locked={locked}
        reducedMotion={reducedMotion}
        onChoose={choose}
      />

      {flow.outcome && !flow.outcome.correct ? (
        <RevealAnswer
          answer={picture.en}
          onNext={flow.next}
          onReport={() => api.openReport([item.id])}
        />
      ) : null}
    </div>
  );
}
