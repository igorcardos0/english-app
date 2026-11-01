"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";

import { ActionBar } from "@/components/games/action-bar";
import { HintButton } from "@/components/games/hint-button";
import { LetterKeyboard, letterFromKeyEvent } from "@/components/games/letter-keyboard";
import { RevealAnswer } from "@/components/games/reveal-answer";
import { EmojiImage } from "@/components/ui/emoji-image";
import { Icon } from "@/components/ui/icon";
import { ProgressBar } from "@/components/ui/progress-bar";
import { livesText } from "@/games/engine/logic";
import type { GameBoardProps } from "@/games/engine/types";
import { cn } from "@/lib/utils/cn";

import {
  applyHangmanHint,
  guessLetter,
  HANGMAN_ENERGY,
  HANGMAN_MAX_HINTS,
  initialHangmanState,
  keyStateOf,
  maskedAnswer,
  maskedLabel,
  partOfSpeechPt,
  type HangmanData,
  type HangmanWord,
  type HangmanWordState,
} from "./logic";

/** `duration.slow` (valor de referência): pausa entre a palavra completa e a próxima. */
export const HANGMAN_ADVANCE_MS = 320;
export const HANGMAN_IDLE_SAY = "Qual letra vem agora?";

const joinPositions = (positions: readonly number[]) => {
  const list = positions.map((p) => String(p + 1));
  return list.length <= 1 ? list.join("") : `${list.slice(0, -1).join(", ")} e ${list.at(-1)}`;
};

/** Tabuleiro da Forca (hangman.md): Energia do Bit (6) por palavra, separada das vidas. */
export function HangmanBoard({
  round,
  api,
  inactive,
  lives,
  reducedMotion,
}: GameBoardProps<HangmanData>) {
  const [index, setIndex] = useState(0);
  const [word, setWord] = useState<HangmanWordState>(initialHangmanState);
  const [hintsLeft, setHintsLeft] = useState(HANGMAN_MAX_HINTS);
  const rootRef = useRef<HTMLDivElement>(null);
  const answerRef = useRef<HTMLDivElement>(null);
  const current = round.data.words[index] as HangmanWord | undefined;
  const isLast = index >= round.data.words.length - 1;
  const locked = inactive || word.status !== "playing";

  useEffect(() => {
    if (!current) return;
    api.setCurrentItem(current.itemId);
    api.say("info", HANGMAN_IDLE_SAY);
  }, [api, current]);

  // Foco no tabuleiro a cada palavra nova (o teclado físico digita com o foco em qualquer lugar dele).
  useEffect(() => {
    if (inactive) return;
    const root = rootRef.current;
    if (root && !root.contains(document.activeElement)) root.focus({ preventScroll: true });
  }, [inactive, index]);

  // Palavra completa → próxima depois de duration.slow (a última fica: o motor encerra a partida).
  useEffect(() => {
    if (word.status !== "won" || isLast || inactive) return;
    const timer = window.setTimeout(() => {
      setIndex((i) => i + 1);
      setWord(initialHangmanState());
    }, HANGMAN_ADVANCE_MS);
    return () => window.clearTimeout(timer);
  }, [word.status, isLast, inactive]);

  if (!current) return null;

  const finishWon = () =>
    api.resolveItem(current.itemId, true, {
      say: "Descobriu!",
      announce: `Certo! ${current.en}, ${current.pt}.`,
      anchor: answerRef.current,
    });

  const guess = (letter: string) => {
    if (locked) return;
    const r = guessLetter(current, word, letter);
    if (r.result === "ignored" || r.result === "repeat") return;
    setWord(r.state);
    if (r.result === "hit") {
      if (r.state.status === "won") finishWon();
      else
        api.announce(
          `Tem ${letter}: ${r.positions.length > 1 ? "posições" : "posição"} ${joinPositions(r.positions)}.`,
        );
      return;
    }
    if (r.state.status === "lost") {
      api.resolveItem(current.itemId, false, {
        answer: current.en,
        announce: `A palavra era ${current.en}. ${livesText(lives - 1)}.`,
        anchor: answerRef.current,
      });
      return;
    }
    if (r.state.energy <= 2) {
      api.say("info", "Cuidado, pouca energia!");
      api.announce(`Não tem ${letter}. Energia baixa: ${r.state.energy} de ${HANGMAN_ENERGY}.`);
    } else {
      api.announce(`Não tem ${letter}. Energia: ${r.state.energy} de ${HANGMAN_ENERGY}.`);
    }
  };

  const applyHint = () => {
    if (locked || hintsLeft <= 0) return;
    const hint = applyHangmanHint(current, word);
    if (!hint) return;
    setHintsLeft((n) => n - 1);
    setWord(hint.state);
    api.hintUsed();
    if (hint.state.status === "won") {
      finishWon();
      return;
    }
    api.say("hint", "Uma ajudinha: revelei uma letra.");
    api.announce(
      `Dica: ${hint.letter}, ${hint.positions.length > 1 ? "posições" : "posição"} ${joinPositions(hint.positions)}.`,
    );
  };

  const next = () => {
    if (inactive) return;
    setIndex((i) => Math.min(i + 1, round.data.words.length - 1));
    setWord(initialHangmanState());
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (inactive) return;
    const letter = letterFromKeyEvent(event.nativeEvent);
    if (letter) {
      event.preventDefault();
      guess(letter);
    }
  };

  const masked = maskedAnswer(current, word);
  const lost = word.status === "lost";
  const won = word.status === "won";
  const lowEnergy = word.energy <= 2;

  return (
    <div
      ref={rootRef}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      className="flex flex-col gap-4 outline-none"
      data-testid="hangman-board"
    >
      <div className="flex items-center gap-3">
        <EmojiImage code={current.emoji} label={current.pt} size="md" />
        <p className="flex flex-col">
          <span className="type-h3 text-fg">{current.pt}</span>
          <span className="type-caption text-fg-muted">{partOfSpeechPt(current.partOfSpeech)}</span>
        </p>
      </div>

      <div
        ref={answerRef}
        role="img"
        aria-label={maskedLabel(masked)}
        lang="en"
        className="flex justify-center gap-1"
      >
        {masked.map((letter, i) => {
          const missing = lost && letter === null;
          return (
            <span
              key={i}
              aria-hidden="true"
              className={cn(
                "flex h-12 max-w-12 min-w-0 flex-1 items-end justify-center border-b-4 pb-1 type-number-lg",
                won ? "border-line-success text-fg-success" : "border-strong text-fg",
                missing && "text-fg-danger",
              )}
            >
              {letter ?? (missing ? current.answer[i] : "")}
            </span>
          );
        })}
      </div>

      <div className="flex flex-col gap-1">
        <p className="flex items-center justify-between type-body-sm text-fg">
          <span>Energia do Bit</span>
          <span className={cn(lowEnergy && "text-fg-warning")}>
            {lowEnergy ? <Icon name="warning" className="mr-1 align-middle" /> : null}
            {word.energy} de {HANGMAN_ENERGY}
          </span>
        </p>
        <ProgressBar
          value={word.energy}
          max={HANGMAN_ENERGY}
          variant="segmented"
          label="Energia do Bit"
          valueText={`${word.energy} de ${HANGMAN_ENERGY}`}
        />
      </div>

      {lost ? (
        <RevealAnswer
          answer={current.en}
          onNext={next}
          onReport={() => api.openReport([current.itemId])}
        />
      ) : (
        <LetterKeyboard
          onKey={guess}
          keyState={(letter) => keyStateOf(current, word, letter)}
          disabled={locked}
          reducedMotion={reducedMotion}
        />
      )}

      <ActionBar>
        <HintButton remaining={hintsLeft} onUse={applyHint} disabled={locked} />
      </ActionBar>
    </div>
  );
}
