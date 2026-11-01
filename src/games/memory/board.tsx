"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

import { GameTile } from "@/components/games/game-tile";
import { EmojiImage } from "@/components/ui/emoji-image";
import { livesText } from "@/games/engine/logic";
import type { GameBoardProps } from "@/games/engine/types";
import { useRovingGrid } from "@/games/engine/use-roving-grid";

import {
  cardLabel,
  cardView,
  closeOpen,
  createMemoryState,
  flipCard,
  memoryColumns,
  type MemoryData,
  type MemoryState,
} from "./logic";

/** Sem par: as 2 cartas fecham após 1 s (ou no próximo toque). */
const CLOSE_AFTER_MS = 1000;

function useBoardColumns(ref: RefObject<HTMLElement | null>): 3 | 4 {
  const [cols, setCols] = useState<3 | 4>(4);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setCols(memoryColumns(el.clientWidth));
    update();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return cols;
}

/** Tabuleiro do Jogo da memória (memory.md): grade de cartas 2:3, 4 × 3 (3 × 4 abaixo de 360 px úteis). */
export function MemoryBoard({
  round,
  api,
  inactive,
  lives,
  reducedMotion,
}: GameBoardProps<MemoryData>) {
  const { cards } = round.data;
  const [state, setState] = useState<MemoryState>(createMemoryState);
  const stateRef = useRef(state);
  const wrapRef = useRef<HTMLDivElement>(null);
  const tileRefs = useRef(new Map<number, HTMLButtonElement>());
  const cols = useBoardColumns(wrapRef);
  const rows = Math.ceil(cards.length / cols);

  const commit = useCallback((next: MemoryState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  // Pausa/fim: cartas abertas da jogada fecham.
  useEffect(() => {
    if (inactive) commit(closeOpen(stateRef.current));
  }, [inactive, commit]);

  // Sem par: fecha sozinho depois de 1 s.
  useEffect(() => {
    if (!state.mismatch || inactive) return;
    const t = setTimeout(() => commit(closeOpen(stateRef.current)), CLOSE_AFTER_MS);
    return () => clearTimeout(t);
  }, [state.mismatch, inactive, commit]);

  useEffect(() => {
    api.say("info", "Vire duas cartas para achar um par.");
  }, [api]);

  const flip = useCallback(
    (index: number) => {
      if (inactive) return;
      const { state: next, event } = flipCard(stateRef.current, cards, index);
      commit(next);
      const anchor = tileRefs.current.get(index) ?? null;
      switch (event.type) {
        case "flipped":
          api.setCurrentItem(event.card.pairId);
          api.announce(event.card.text);
          break;
        case "match": {
          const [a, b] = event.cards;
          const en = a.side === "en" ? a.text : b.text;
          const pt = a.side === "pt" ? a.text : b.text;
          api.resolveItem(event.pairId, true, {
            say: "Muito bem! Você encontrou um par!",
            announce: `Par! ${en}, ${pt}.`,
            anchor,
          });
          break;
        }
        case "mismatch": {
          if (event.memoryError) {
            const word = event.cards[0].text;
            api.loseLife(event.pairId, {
              announce: `Errado. Você já tinha visto o par de ${word}. ${livesText(Math.max(0, lives - 1))}.`,
              anchor,
            });
          } else {
            api.breakCombo();
            api.announce("Não é par.");
          }
          break;
        }
        default:
          break;
      }
    },
    [api, cards, commit, inactive, lives],
  );

  const grid = useRovingGrid({
    rows,
    cols,
    isCellDisabled: (r, c) => r * cols + c >= cards.length,
    onActivate: (r, c) => flip(r * cols + c),
  });

  return (
    <div ref={wrapRef} className="mx-auto w-full max-w-app">
      <div
        role="grid"
        aria-label={`Cartas, ${cols} colunas e ${rows} linhas`}
        className="flex flex-col gap-2"
      >
        {Array.from({ length: rows }, (_, r) => (
          <div
            role="row"
            key={r}
            className="grid gap-2"
            style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: cols }, (_, c) => {
              const card = cards[r * cols + c];
              if (!card) return <div role="gridcell" key={c} aria-hidden="true" />;
              const view = cardView(state, card);
              const locked = view === "correct" || state.open.includes(card.index);
              const cell = grid.getCellProps(r, c);
              return (
                <div role="gridcell" key={c} className="flex">
                  <GameTile
                    {...cell}
                    ref={(el) => {
                      cell.ref(el);
                      if (el) tileRefs.current.set(card.index, el);
                      else tileRefs.current.delete(card.index);
                    }}
                    shape="card"
                    state={view}
                    reducedMotion={reducedMotion}
                    aria-label={cardLabel(state, card)}
                    aria-disabled={locked || inactive || undefined}
                    data-card-index={card.index}
                    onClick={() => flip(card.index)}
                    className={`${cols === 4 ? "aspect-2/3" : "aspect-square"} w-full max-w-[calc(var(--bt-size-game-cell-max)*2)] justify-center`}
                  >
                    {card.side === "en" ? (
                      <>
                        <EmojiImage code={card.emoji} label="" decorative size="md" />
                        <span
                          lang="en"
                          className="line-clamp-2 type-body-sm font-extrabold break-words"
                        >
                          {card.text}
                        </span>
                      </>
                    ) : (
                      <span className="line-clamp-2 type-body-sm font-extrabold break-words">
                        {card.text}
                      </span>
                    )}
                  </GameTile>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
