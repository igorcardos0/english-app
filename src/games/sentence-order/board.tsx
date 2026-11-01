"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

import { ActionBar } from "@/components/games/action-bar";
import { GameTile, type GameTileState } from "@/components/games/game-tile";
import { HintButton } from "@/components/games/hint-button";
import { RevealAnswer } from "@/components/games/reveal-answer";
import { Button } from "@/components/ui/button";
import type { GameBoardProps } from "@/games/engine/types";
import { isTypingTarget } from "@/lib/games/board-helpers";
import { livesText } from "@/lib/games/round-helpers";
import { useItemFlow } from "@/lib/games/use-item-flow";
import { cn } from "@/lib/utils/cn";

import {
  answerTexts,
  applyHint,
  isCorrectOrder,
  moveBlock,
  wrongPositions,
  type OrderSentence,
  type SentenceOrderData,
} from "./logic";

export const ORDER_IDLE_SAY = "Monte a frase em inglês.";
export const ORDER_VERIFY_HELP = "Use todas as palavras para verificar.";

const BLOCK_CLASS = "w-auto justify-center px-3 pr-3 type-body font-extrabold";

type Zone = "bank" | "answer";

/** Tabuleiro do Ordene a frase (sentence-order.md › Layout, Interação e Acessibilidade). */
export function SentenceOrderBoard({
  round,
  api,
  inactive,
  lives,
  reducedMotion,
}: GameBoardProps<SentenceOrderData>) {
  const verifyHelpId = useId();
  const [hintsLeft, setHintsLeft] = useState(round.data.hints);
  const [placedBy, setPlacedBy] = useState<{ index: number; ids: string[] }>({ index: 0, ids: [] });
  const [active, setActive] = useState<{ bank: number; answer: number }>({ bank: 0, answer: 0 });
  const bankRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const answerRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const actionsRef = useRef<HTMLDivElement | null>(null);
  const answerAreaRef = useRef<HTMLDivElement | null>(null);
  const pendingFocus = useRef<{ zone: Zone | "verify"; index: number } | null>(null);

  const { setPrompt, ...flow } = useItemFlow({
    itemIds: round.items.map((item) => item.id),
    api,
    inactive,
    idleSay: ORDER_IDLE_SAY,
  });
  const sentence = round.data.sentences[flow.index] as OrderSentence;
  const item = round.items[flow.index];
  // Item novo: a montagem recomeça vazia (sem efeito: o índice faz parte do estado).
  const placed = placedBy.index === flow.index ? placedBy.ids : [];
  const setPlaced = (ids: string[]) => setPlacedBy({ index: flow.index, ids });
  const placedSet = new Set(placed);
  const bank = sentence.blocks.filter((b) => !placedSet.has(b.id));
  const texts = answerTexts(sentence, placed);
  const locked = inactive || flow.outcome !== null;
  const complete = bank.length === 0;
  const wrong =
    flow.outcome && !flow.outcome.correct ? new Set(wrongPositions(sentence, placed)) : null;

  useEffect(() => {
    const target = pendingFocus.current;
    if (!target) return;
    pendingFocus.current = null;
    if (target.zone === "verify")
      actionsRef.current?.querySelector<HTMLButtonElement>("[data-verify]")?.focus();
    else if (target.zone === "bank") bankRefs.current[target.index]?.focus();
    else answerRefs.current[target.index]?.focus();
  });

  if (!item) return null;

  const focusAfter = (zone: Zone, index: number, bankLeft: number, answerLeft: number) => {
    let target: { zone: Zone | "verify"; index: number };
    if (zone === "bank") {
      target =
        bankLeft > 0
          ? { zone: "bank", index: Math.min(index, bankLeft - 1) }
          : { zone: "verify", index: 0 };
    } else {
      target =
        answerLeft > 0
          ? { zone: "answer", index: Math.min(index, answerLeft - 1) }
          : { zone: "bank", index: 0 };
    }
    pendingFocus.current = target;
    if (target.zone !== "verify") {
      const { zone: focusZone, index: focusIndex } = target;
      setActive((a) => ({ ...a, [focusZone]: focusIndex }));
    }
  };

  const place = (blockId: string, bankIndex: number) => {
    if (locked) return;
    const next = [...placed, blockId];
    setPlaced(next);
    const text = answerTexts(sentence, [blockId])[0] ?? "";
    api.announce(`${text}, posição ${next.length} de ${sentence.blocks.length}.`);
    focusAfter("bank", bankIndex, bank.length - 1, next.length);
  };

  const unplace = (position: number) => {
    if (locked) return;
    const next = placed.filter((_, i) => i !== position);
    setPlaced(next);
    focusAfter("answer", position, bank.length + 1, next.length);
  };

  const undo = () => {
    if (locked || placed.length === 0) return;
    setPlaced(placed.slice(0, -1));
  };

  const clear = () => {
    if (locked || placed.length === 0) return;
    setPlaced([]);
  };

  const hint = () => {
    if (locked || hintsLeft <= 0) return;
    const next = applyHint(sentence, placed);
    if (!next) return;
    setPlaced(next);
    setHintsLeft((n) => n - 1);
    api.hintUsed();
    const text = sentence.answer[next.length - 1] ?? "";
    api.say("hint", `Uma ajudinha: a palavra ${next.length} é "${text}".`);
    api.announce(`${text}, posição ${next.length} de ${sentence.blocks.length}.`);
  };

  const verify = () => {
    if (locked || !complete) return;
    const correct = isCorrectOrder(sentence, placed);
    const anchor = answerAreaRef.current;
    flow.resolve(
      correct,
      null,
      correct
        ? { announce: `Certo! ${sentence.en}`, anchor }
        : {
            answer: sentence.en,
            announce: `Errado. A frase certa é: ${sentence.en} ${livesText(lives - 1)}.`,
            anchor,
          },
    );
  };

  const onBoardKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (inactive || isTypingTarget(event.target)) return;
    if (event.key === "Backspace" && !event.altKey && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      undo();
    }
  };

  const onBlockKeyDown = (event: KeyboardEvent<HTMLButtonElement>, zone: Zone, index: number) => {
    if (event.ctrlKey || event.metaKey) return;
    const refs = zone === "bank" ? bankRefs.current : answerRefs.current;
    const count = zone === "bank" ? bank.length : placed.length;
    if (
      zone === "answer" &&
      event.altKey &&
      (event.key === "ArrowLeft" || event.key === "ArrowRight")
    ) {
      event.preventDefault();
      if (locked) return;
      const delta = event.key === "ArrowLeft" ? -1 : 1;
      const next = moveBlock(placed, index, delta);
      const to = Math.max(0, Math.min(placed.length - 1, index + delta));
      setPlaced(next);
      api.announce(`${texts[index] ?? ""}, posição ${to + 1} de ${sentence.blocks.length}.`);
      pendingFocus.current = { zone: "answer", index: to };
      setActive((a) => ({ ...a, answer: to }));
      return;
    }
    if (event.altKey) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      const to = Math.max(0, Math.min(count - 1, index + (event.key === "ArrowLeft" ? -1 : 1)));
      setActive((a) => ({ ...a, [zone]: to }));
      refs[to]?.focus();
    } else if (event.key === "Enter" && zone === "answer" && complete) {
      // Com o banco vazio, Enter verifica (Espaço continua devolvendo o bloco).
      event.preventDefault();
      verify();
    }
  };

  const blockState = (position: number): GameTileState => {
    // Antes de verificar, "front": o glifo check do estado "selected" pareceria acerto.
    if (!flow.outcome) return "front";
    if (flow.outcome.correct) return "correct";
    return wrong?.has(position) ? "wrong" : "correct";
  };

  return (
    <div className="flex flex-col gap-4" onKeyDown={onBoardKeyDown}>
      <p
        ref={setPrompt}
        tabIndex={-1}
        className="rounded-md type-h3 text-fg focus-visible:focus-ring"
      >
        {sentence.pt}
      </p>

      <div
        ref={answerAreaRef}
        className="flex min-h-[calc(2*var(--bt-size-touch-target)+var(--bt-space-4))] flex-col gap-2 rounded-md border-pixel border-dashed border-strong bg-surface-sunken p-2"
      >
        <span className="type-caption text-fg-muted">Sua resposta</span>
        <div
          role="group"
          aria-label={`Sua resposta: ${texts.length > 0 ? texts.join(", ") : "vazia"}`}
          lang="en"
          className="flex flex-wrap items-center gap-2"
        >
          {placed.map((id, position) => (
            <GameTile
              key={id}
              ref={(el) => {
                answerRefs.current[position] = el;
              }}
              shape="option"
              state={blockState(position)}
              reducedMotion={reducedMotion}
              tabIndex={position === Math.min(active.answer, placed.length - 1) ? 0 : -1}
              aria-disabled={locked || undefined}
              className={BLOCK_CLASS}
              onFocus={() => setActive((a) => ({ ...a, answer: position }))}
              onKeyDown={(event) => onBlockKeyDown(event, "answer", position)}
              onClick={() => unplace(position)}
            >
              {texts[position]}
            </GameTile>
          ))}
          {sentence.punctuation ? (
            <span aria-hidden="true" className="type-h3 text-fg">
              {sentence.punctuation}
            </span>
          ) : null}
        </div>
      </div>

      {flow.outcome && !flow.outcome.correct ? (
        <p className="type-body text-fg-success" lang="en">
          {sentence.en}
        </p>
      ) : null}

      <div
        role="group"
        aria-label="Palavras disponíveis"
        lang="en"
        className={cn("flex min-h-touch-target flex-wrap gap-2")}
      >
        {bank.map((block, index) => (
          <GameTile
            key={block.id}
            ref={(el) => {
              bankRefs.current[index] = el;
            }}
            shape="option"
            state={locked ? "disabled" : "front"}
            reducedMotion={reducedMotion}
            tabIndex={index === Math.min(active.bank, bank.length - 1) ? 0 : -1}
            className={BLOCK_CLASS}
            onFocus={() => setActive((a) => ({ ...a, bank: index }))}
            onKeyDown={(event) => onBlockKeyDown(event, "bank", index)}
            onClick={() => place(block.id, index)}
          >
            {block.text}
          </GameTile>
        ))}
      </div>

      {flow.outcome && !flow.outcome.correct ? (
        <RevealAnswer
          answer={sentence.en}
          onNext={flow.next}
          onReport={() => api.openReport([item.id])}
        />
      ) : (
        <div ref={actionsRef}>
          <ActionBar>
            <Button
              variant="secondary"
              iconStart="undo"
              onClick={undo}
              disabled={locked || placed.length === 0}
            >
              Apagar
            </Button>
            <Button
              variant="secondary"
              iconStart="close"
              onClick={clear}
              disabled={locked || placed.length === 0}
            >
              Limpar
            </Button>
            <HintButton remaining={hintsLeft} onUse={hint} disabled={locked} />
            <Button
              data-verify=""
              onClick={verify}
              disabled={locked || !complete}
              aria-describedby={complete ? undefined : verifyHelpId}
            >
              Verificar
            </Button>
            {complete ? null : (
              <p id={verifyHelpId} className="w-full text-center type-caption text-fg-muted">
                {ORDER_VERIFY_HELP}
              </p>
            )}
          </ActionBar>
        </div>
      )}
    </div>
  );
}
