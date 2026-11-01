"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";

import { HintButton } from "@/components/games/hint-button";
import { RevealAnswer } from "@/components/games/reveal-answer";
import { Button } from "@/components/ui/button";
import { EmojiImage } from "@/components/ui/emoji-image";
import { Icon } from "@/components/ui/icon";
import { INPUT_CLASSES } from "@/components/ui/text-field";
import type { GameBoardProps } from "@/games/engine/types";
import { cn } from "@/lib/utils/cn";

import {
  checkTranslation,
  hintPrefix,
  partOfSpeechPt,
  spell,
  TYPE_MAX_HINTS,
  withPrefix,
  type TranslationVerdict,
  type TypeTranslationData,
  type TypeWord,
} from "./logic";

export const TYPE_ADVANCE_MS = 320;
export const TYPE_IDLE_SAY = "Como se escreve em inglês?";

const livesText = (n: number) => (n === 1 ? "1 vida" : `${Math.max(0, n)} vidas`);

/** Tabuleiro do Digite a tradução (type-translation.md): campo de texto real, uma tentativa por palavra. */
export function TypeTranslationBoard({
  round,
  api,
  inactive,
  lives,
}: GameBoardProps<TypeTranslationData>) {
  const [index, setIndex] = useState(0);
  const [value, setValue] = useState("");
  const [prefix, setPrefix] = useState("");
  const [verdict, setVerdict] = useState<TranslationVerdict | null>(null);
  const [hintsLeft, setHintsLeft] = useState(TYPE_MAX_HINTS);
  const inputRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const fieldId = useId();
  const clueId = useId();
  const resultId = useId();
  const helpId = useId();
  const current = round.data.words[index] as TypeWord | undefined;
  const isLast = index >= round.data.words.length - 1;
  const locked = inactive || verdict !== null;

  useEffect(() => {
    if (!current) return;
    api.setCurrentItem(current.itemId);
    api.say("info", TYPE_IDLE_SAY);
  }, [api, current]);

  // Foco no campo ao surgir o item (e ao retomar a partida).
  useEffect(() => {
    if (!inactive && verdict === null) inputRef.current?.focus({ preventScroll: true });
  }, [inactive, index, verdict]);

  // Quase certo: foco em "Próxima" (o teclado do sistema fecha).
  useEffect(() => {
    if (verdict === "near")
      resultRef.current?.querySelector<HTMLButtonElement>("[data-near-next]")?.focus();
  }, [verdict]);

  const goNext = () => {
    if (inactive || isLast) return;
    setIndex((i) => i + 1);
    setValue("");
    setPrefix("");
    setVerdict(null);
  };

  useEffect(() => {
    if (verdict !== "correct" || isLast || inactive) return;
    const timer = window.setTimeout(goNext, TYPE_ADVANCE_MS);
    return () => window.clearTimeout(timer);
    // goNext lê só estado estável do item; o efeito depende do veredito
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verdict, isLast, inactive]);

  if (!current) return null;
  const empty = value.trim().length === 0;

  const verify = (event?: FormEvent) => {
    event?.preventDefault();
    if (locked || empty) return;
    const result = checkTranslation(value, current.en, round.data.otherAnswers);
    setVerdict(result);
    const anchor = inputRef.current;
    if (result === "correct") {
      api.resolveItem(current.itemId, true, {
        announce: `Certo! ${current.en}, ${current.pt}.`,
        anchor,
      });
    } else if (result === "near") {
      api.resolveItem(current.itemId, true, {
        say: "Quase perfeito! Olha a grafia.",
        announce: `Quase! Conta como certo. A grafia é ${spell(current.en)}.`,
        anchor,
      });
    } else {
      api.resolveItem(current.itemId, false, {
        answer: current.en,
        announce: `Errado. A resposta é ${current.en}. ${livesText(lives - 1)}.`,
        anchor,
      });
    }
  };

  const applyHint = () => {
    if (locked || hintsLeft <= 0 || prefix) return;
    const p = hintPrefix(current.en);
    if (!p) return;
    setPrefix(p);
    setValue((v) => withPrefix(v, p));
    setHintsLeft((n) => n - 1);
    api.hintUsed();
    const text = `Começa com ${p}.`;
    api.say("hint", `Uma ajudinha: ${text}`);
    api.announce(`Dica: ${text}`);
    inputRef.current?.focus();
  };

  const onInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    // Esc tira o foco do campo; um segundo Esc (fora do campo) pausa no motor.
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      inputRef.current?.blur();
    }
  };

  const answered = verdict !== null;
  const describedBy = [clueId, answered ? resultId : null, empty ? helpId : null]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="flex flex-col gap-4" data-testid="type-translation-board">
      <div id={clueId} className="flex items-center gap-3">
        <EmojiImage code={current.emoji} label={current.pt} size="md" />
        <p className="flex flex-col">
          <span className="type-h2 text-fg">{current.pt}</span>
          <span className="type-caption text-fg-muted">{partOfSpeechPt(current.partOfSpeech)}</span>
        </p>
      </div>

      <form onSubmit={verify} className="flex flex-col gap-3" noValidate>
        <div className="flex flex-col gap-2">
          <label htmlFor={fieldId} className="type-label text-fg">
            Em inglês
          </label>
          <div className="relative">
            <input
              ref={inputRef}
              id={fieldId}
              type="text"
              lang="en"
              inputMode="text"
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="done"
              placeholder="Type here"
              maxLength={40}
              value={value}
              readOnly={answered}
              aria-invalid={verdict === "wrong" ? true : undefined}
              aria-describedby={describedBy || undefined}
              onChange={(event) => setValue(withPrefix(event.target.value, prefix))}
              onKeyDown={onInputKeyDown}
              className={cn(
                INPUT_CLASSES,
                "type-h3 pr-12",
                (verdict === "correct" || verdict === "near") && "border-line-success",
              )}
            />
            {answered ? (
              <span
                aria-hidden="true"
                className={cn(
                  "absolute inset-y-0 right-3 flex items-center",
                  verdict === "wrong" ? "text-fg-danger" : "text-fg-success",
                )}
              >
                <Icon name={verdict === "wrong" ? "close" : "check"} />
              </span>
            ) : null}
          </div>
          {empty && !answered ? (
            <p id={helpId} className="type-body-sm text-fg-muted">
              Digite sua resposta para verificar.
            </p>
          ) : null}
        </div>

        {!answered ? (
          <div className="grid grid-cols-2 gap-2">
            <HintButton
              remaining={hintsLeft}
              onUse={applyHint}
              disabled={locked || prefix !== ""}
            />
            <Button type="submit" disabled={locked || empty}>
              Verificar
            </Button>
          </div>
        ) : null}
      </form>

      <div id={resultId} ref={resultRef}>
        {verdict === "near" ? (
          <div className="flex flex-col gap-3 rounded-md border-pixel border-line-success bg-surface p-4">
            <p className="type-body text-fg">
              A grafia certa é{" "}
              <strong lang="en" className="type-title">
                {current.en}
              </strong>
              .
            </p>
            <Button data-near-next="" onClick={goNext} iconEnd="arrow-right" className="self-end">
              Próxima
            </Button>
          </div>
        ) : null}
        {verdict === "wrong" ? (
          <RevealAnswer
            answer={current.en}
            onNext={goNext}
            onReport={() => api.openReport([current.itemId])}
          />
        ) : null}
      </div>
    </div>
  );
}
