"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

import { OptionGrid, optionIndexFromKey } from "@/components/games/option-grid";
import { RevealAnswer } from "@/components/games/reveal-answer";
import type { GameBoardProps, GameEngineApi } from "@/games/engine/types";
import { livesText } from "@/lib/games/round-helpers";
import { readGameTimerPreference, timerSecondsFor } from "@/lib/games/timer-preference";
import { isTypingTarget, optionStates } from "@/lib/games/board-helpers";
import { useItemFlow } from "@/lib/games/use-item-flow";

import type { QuizData, QuizQuestion } from "./logic";

export const QUIZ_IDLE_SAY = "Rápido, mas com calma!";
export const QUIZ_TIMEOUT_SAY = "O tempo acabou. Olha a resposta.";
export const QUIZ_WARNING_SECONDS = 3;

/** Cronômetro da pergunta (montado de novo a cada pergunta: `key`). Congela com o tabuleiro inativo ou já respondida. */
function QuestionTimer({
  limit,
  running,
  api,
  onTimeout,
}: {
  limit: number;
  running: boolean;
  api: GameEngineApi;
  onTimeout(): void;
}) {
  const [left, setLeft] = useState(limit);
  const onTimeoutRef = useRef(onTimeout);
  useEffect(() => {
    onTimeoutRef.current = onTimeout;
  });

  const done = left <= 0;
  useEffect(() => {
    if (!running || done) return;
    const timer = window.setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [running, done]);

  useEffect(() => {
    api.setTimer(left);
    if (left === QUIZ_WARNING_SECONDS) api.announce(`Faltam ${QUIZ_WARNING_SECONDS} segundos.`);
    if (left === 0) onTimeoutRef.current();
  }, [api, left]);

  return null;
}

/** Tabuleiro do Quiz relâmpago (quick-quiz.md › Layout, Interação e Feedback). */
export function QuizBoard({
  round,
  api,
  inactive,
  lives,
  reducedMotion,
}: GameBoardProps<QuizData>) {
  const promptId = useId();
  // Preferência do aparelho, lida uma vez por partida (mudar em Configurações vale na próxima).
  const [limit] = useState(() =>
    timerSecondsFor(round.data.baseSeconds, readGameTimerPreference()),
  );
  const optionEls = useRef<(HTMLButtonElement | null)[]>([]);
  const { setPrompt, ...flow } = useItemFlow({
    itemIds: round.items.map((item) => item.id),
    api,
    inactive,
    idleSay: QUIZ_IDLE_SAY,
  });
  const question = round.data.questions[flow.index] as QuizQuestion;
  const item = round.items[flow.index];
  const answer = question.options[question.answerIndex] ?? "";
  const answerLang = question.direction === "en-pt" ? "pt" : "en";
  const locked = inactive || flow.outcome !== null;

  useEffect(() => {
    if (limit === null) api.setTimer(null);
    return () => api.setTimer(null);
  }, [api, limit]);

  if (!item) return null;

  const choose = (index: number) => {
    if (locked) return;
    const correct = index === question.answerIndex;
    const anchor = optionEls.current[index] ?? null;
    flow.resolve(
      correct,
      index,
      correct
        ? { announce: `Certo! ${item.en}, ${item.pt}.`, anchor }
        : {
            answer,
            announce: `Errado. A resposta certa é ${answer}. ${livesText(lives - 1)}.`,
            anchor,
          },
    );
  };

  const timeout = () => {
    if (locked) return;
    flow.resolve(false, null, {
      answer,
      say: QUIZ_TIMEOUT_SAY,
      announce: `Tempo esgotado. A resposta certa é ${answer}. ${livesText(lives - 1)}.`,
      anchor: optionEls.current[question.answerIndex] ?? null,
    });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (inactive || isTypingTarget(event.target)) return;
    const index = optionIndexFromKey(event, question.options.length);
    if (index !== null) {
      event.preventDefault();
      choose(index);
    }
  };

  return (
    <div className="flex flex-col gap-4" onKeyDown={onKeyDown}>
      {limit !== null ? (
        <QuestionTimer
          key={flow.index}
          limit={limit}
          running={!locked}
          api={api}
          onTimeout={timeout}
        />
      ) : null}

      <p
        id={promptId}
        ref={setPrompt}
        tabIndex={-1}
        className="flex flex-col items-center gap-1 rounded-md py-2 text-center focus-visible:focus-ring"
      >
        <span className="type-body text-fg-muted">
          {question.direction === "en-pt" ? "O que significa" : "Como se diz em inglês"}
        </span>{" "}
        <span
          lang={question.direction === "en-pt" ? "en" : undefined}
          className="type-display break-words text-fg"
        >
          {question.prompt}
        </span>
      </p>

      <OptionGrid
        labelledBy={promptId}
        options={question.options.map((label, index) => ({
          label,
          lang: answerLang,
          state: optionStates(flow.outcome, question.answerIndex, question.options.length)[index],
        }))}
        chosen={flow.outcome?.choice ?? null}
        locked={locked}
        reducedMotion={reducedMotion}
        optionRef={(index, el) => {
          optionEls.current[index] = el;
        }}
        onChoose={choose}
      />

      {flow.outcome && !flow.outcome.correct ? (
        <RevealAnswer
          answer={answer}
          lang={answerLang}
          onNext={flow.next}
          onReport={() => api.openReport([item.id])}
        />
      ) : null}
    </div>
  );
}
