"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

import { ActionBar } from "@/components/games/action-bar";
import { GameTile } from "@/components/games/game-tile";
import { HintButton } from "@/components/games/hint-button";
import { letterFromKeyEvent } from "@/components/games/letter-keyboard";
import { RevealAnswer } from "@/components/games/reveal-answer";
import { Button } from "@/components/ui/button";
import { EmojiImage } from "@/components/ui/emoji-image";
import { Icon } from "@/components/ui/icon";
import type { GameBoardProps } from "@/games/engine/types";
import { cn } from "@/lib/utils/cn";

import {
  applyScrambleHint,
  backspace,
  clearSlots,
  initialScrambleState,
  isComplete,
  isCorrect,
  isTileUsed,
  placeTile,
  SCRAMBLE_MAX_HINTS,
  shuffleBank,
  slotLetters,
  typeLetter,
  type ScrambleData,
  type ScrambleState,
  type ScrambleWord,
} from "./logic";

export const SCRAMBLE_ADVANCE_MS = 320;
export const SCRAMBLE_IDLE_SAY = "Monte a palavra em inglês.";

const livesText = (n: number) => (n === 1 ? "1 vida" : `${Math.max(0, n)} vidas`);

type Outcome = null | "correct" | "wrong";

/** Banco em 360: até 6 letras numa linha ((328 − 5 × 8) / 6 = 48 px); 7–8 letras em 2 linhas de 4 (76 px). */
const BANK_COLUMNS: Record<number, string> = {
  3: "grid-cols-3",
  4: "grid-cols-4",
  5: "grid-cols-5",
  6: "grid-cols-6",
};

/** Tabuleiro da Palavra embaralhada (word-scramble.md): banco de letras → casas, uma verificação por palavra. */
export function ScrambleBoard({
  round,
  api,
  inactive,
  lives,
  reducedMotion,
}: GameBoardProps<ScrambleData>) {
  const [index, setIndex] = useState(0);
  const firstWord = round.data.words[0] as ScrambleWord;
  const [state, setState] = useState<ScrambleState>(() => initialScrambleState(firstWord));
  const [outcome, setOutcome] = useState<Outcome>(null);
  const [hintsLeft, setHintsLeft] = useState(SCRAMBLE_MAX_HINTS);
  const rootRef = useRef<HTMLDivElement>(null);
  const slotsRef = useRef<HTMLDivElement>(null);
  const tileRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const helpId = useId();
  const current = round.data.words[index] as ScrambleWord | undefined;
  const isLast = index >= round.data.words.length - 1;
  const locked = inactive || outcome !== null;

  useEffect(() => {
    if (!current) return;
    api.setCurrentItem(current.itemId);
    api.say("info", SCRAMBLE_IDLE_SAY);
  }, [api, current]);

  useEffect(() => {
    if (inactive) return;
    const root = rootRef.current;
    if (root && !root.contains(document.activeElement)) root.focus({ preventScroll: true });
  }, [inactive, index]);

  const goTo = (nextIndex: number) => {
    const word = round.data.words[nextIndex];
    if (!word) return;
    setIndex(nextIndex);
    setState(initialScrambleState(word));
    setOutcome(null);
  };

  useEffect(() => {
    if (outcome !== "correct" || isLast || inactive) return;
    const timer = window.setTimeout(() => goTo(index + 1), SCRAMBLE_ADVANCE_MS);
    return () => window.clearTimeout(timer);
    // goTo é recriado a cada render; o efeito só depende do resultado do item
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outcome, isLast, inactive, index]);

  if (!current) return null;
  const letters = slotLetters(current, state);
  const complete = isComplete(state);

  const update = (next: ScrambleState, placedSlot?: number) => {
    if (next === state) return;
    setState(next);
    if (placedSlot !== undefined) {
      const letter = slotLetters(current, next)[placedSlot];
      api.announce(`${letter}, posição ${placedSlot + 1} de ${current.answer.length}.`);
    }
  };

  const place = (bankIndex: number) => {
    if (locked) return;
    const slot = state.slots.indexOf(null);
    update(placeTile(state, bankIndex), slot === -1 ? undefined : slot);
  };

  const type = (letter: string) => {
    if (locked) return;
    const slot = state.slots.indexOf(null);
    update(typeLetter(current, state, letter), slot === -1 ? undefined : slot);
  };

  const verify = () => {
    if (locked || !complete) return;
    if (isCorrect(current, state)) {
      setOutcome("correct");
      api.resolveItem(current.itemId, true, {
        announce: `Certo! ${current.en}, ${current.pt}.`,
        anchor: slotsRef.current,
      });
    } else {
      setOutcome("wrong");
      api.resolveItem(current.itemId, false, {
        answer: current.en,
        announce: `Errado. A palavra é ${current.en}. ${livesText(lives - 1)}.`,
        anchor: slotsRef.current,
      });
    }
  };

  const applyHint = () => {
    if (locked || hintsLeft <= 0) return;
    const hint = applyScrambleHint(current, state);
    if (!hint) return;
    setHintsLeft((n) => n - 1);
    setState(hint.state);
    api.hintUsed();
    const text = `Uma ajudinha: a próxima letra é ${hint.letter}.`;
    api.say("hint", text);
    api.announce(text);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (inactive || outcome !== null) return;
    const letter = letterFromKeyEvent(event.nativeEvent);
    if (letter) {
      event.preventDefault();
      type(letter);
      return;
    }
    const onButton = event.target instanceof HTMLButtonElement;
    if (event.key === "Backspace") {
      event.preventDefault();
      update(backspace(state));
    } else if (event.key === "Delete") {
      event.preventDefault();
      update(clearSlots(state));
    } else if (event.key === "Enter" && !onButton) {
      event.preventDefault();
      verify();
    }
  };

  /** ←/→ entre as letras disponíveis do banco (as usadas saem da ordem de foco). */
  const onTileKeyDown = (event: KeyboardEvent<HTMLButtonElement>, position: number) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const step = event.key === "ArrowRight" ? 1 : -1;
    for (let p = position + step; p >= 0 && p < state.order.length; p += step) {
      const bankIndex = state.order[p] as number;
      if (!isTileUsed(state, bankIndex)) {
        tileRefs.current[p]?.focus();
        return;
      }
    }
  };

  const bankColumns = current.bank.length <= 6 ? current.bank.length : 4;
  const answerLabel = `Resposta: ${letters.map((l) => l ?? "vazia").join(", ")}`;

  return (
    <div
      ref={rootRef}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      className="flex flex-col gap-4 outline-none"
      data-testid="scramble-board"
    >
      <div className="flex items-center gap-3">
        <EmojiImage code={current.emoji} label={current.pt} size="md" />
        <p className="type-h3 text-fg">{current.pt}</p>
      </div>

      <div
        ref={slotsRef}
        role="img"
        aria-label={answerLabel}
        lang="en"
        className="flex justify-center gap-1"
      >
        {letters.map((letter, i) => {
          const right = outcome !== null && letter === current.answer[i];
          const wrong = outcome === "wrong" && letter !== current.answer[i];
          return (
            <span
              key={i}
              aria-hidden="true"
              className={cn(
                "relative flex aspect-square max-w-12 min-w-0 flex-1 items-center justify-center rounded-sm border-pixel type-number-lg",
                letter === null
                  ? "border-dashed border-default bg-surface"
                  : "border-(--bt-game-tile-border) bg-(--bt-game-tile-front) text-(--bt-game-tile-front-fg)",
                state.hinted[i] && outcome === null && "bg-info-subtle",
                right && "bg-(--bt-game-tile-correct) text-(--bt-game-tile-state-fg)",
                wrong && "bg-(--bt-game-tile-wrong) text-(--bt-game-tile-state-fg)",
              )}
            >
              {letter ?? ""}
              {state.hinted[i] && outcome === null ? (
                <Icon name="lightbulb" className="absolute top-0 right-0 scale-75" />
              ) : null}
              {right || wrong ? (
                <Icon
                  name={wrong ? "close" : "check"}
                  className="absolute top-0 right-0 scale-75"
                />
              ) : null}
            </span>
          );
        })}
      </div>

      {outcome === "wrong" ? (
        <RevealAnswer
          answer={current.en}
          onNext={() => goTo(index + 1)}
          onReport={() => api.openReport([current.itemId])}
        />
      ) : (
        <div
          role="group"
          aria-label="Letras disponíveis"
          className={cn("grid gap-2", BANK_COLUMNS[bankColumns])}
        >
          {state.order.map((bankIndex, position) => {
            const used = isTileUsed(state, bankIndex);
            const letter = current.bank[bankIndex] as string;
            return (
              <GameTile
                key={bankIndex}
                ref={(el) => {
                  tileRefs.current[position] = el;
                }}
                shape="cell"
                state={used ? "disabled" : "front"}
                disabled={used || locked}
                aria-hidden={used ? true : undefined}
                aria-label={used ? undefined : `Letra ${letter}`}
                tabIndex={used ? -1 : undefined}
                reducedMotion={reducedMotion}
                onClick={() => place(bankIndex)}
                onKeyDown={(event) => onTileKeyDown(event, position)}
                className="h-touch-target-comfortable w-full type-number-lg"
              >
                <span aria-hidden="true">{used ? "" : letter}</span>
              </GameTile>
            );
          })}
        </div>
      )}

      <ActionBar>
        {/* 3 × 104 px em 360: o glifo só aparece a partir de `sm` (o rótulo "Embaralhar" não cabe com ele). */}
        <div className="grid w-full grid-cols-3 gap-2 max-sm:[&_.glyph]:hidden">
          <Button
            variant="secondary"
            iconStart="undo"
            onClick={() => update(backspace(state))}
            disabled={locked}
            className="px-1"
          >
            Apagar
          </Button>
          <Button
            variant="secondary"
            iconStart="close"
            onClick={() => update(clearSlots(state))}
            disabled={locked}
            className="px-1"
          >
            Limpar
          </Button>
          <Button
            variant="secondary"
            iconStart="shuffle"
            onClick={() => update(shuffleBank(current, state))}
            disabled={locked}
            className="px-1"
          >
            Embaralhar
          </Button>
        </div>
        <div className="grid w-full grid-cols-2 gap-2">
          <HintButton remaining={hintsLeft} onUse={applyHint} disabled={locked} />
          <Button onClick={verify} disabled={locked || !complete} aria-describedby={helpId}>
            Verificar
          </Button>
          <span
            id={helpId}
            className={cn(
              "col-span-2 text-right type-caption text-fg-muted",
              complete && "sr-only",
            )}
          >
            Preencha todas as casas para verificar.
          </span>
        </div>
      </ActionBar>
    </div>
  );
}
