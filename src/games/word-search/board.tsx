"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";

import { ActionBar } from "@/components/games/action-bar";
import { GameTile, type GameTileState } from "@/components/games/game-tile";
import { HintButton } from "@/components/games/hint-button";
import { EmojiImage } from "@/components/ui/emoji-image";
import { Icon } from "@/components/ui/icon";
import { useRovingGrid } from "@/games/engine/use-roving-grid";
import type { GameBoardProps } from "@/games/engine/types";

import {
  cellKey,
  evaluateSelection,
  letterAt,
  nextHintIndex,
  WS_MAX_HINTS,
  type Cell,
  type WordSearchData,
} from "./logic";

/** `duration.slow`: tempo que as células da seleção errada ficam `wrong`. */
export const WS_WRONG_FLASH_MS = 320;
export const WS_START_SAY = "Agora toque na última letra.";
export const WS_NOT_STRAIGHT = "Selecione em linha reta.";

const livesText = (n: number) => (n === 1 ? "1 vida" : `${Math.max(0, n)} vidas`);
const where = (cell: Cell) => `linha ${cell.row + 1}, coluna ${cell.col + 1}`;

/** Tabuleiro do Caça-palavras (word-search.md): seleção em duas etapas (início → fim), por toque ou teclado. */
export function WordSearchBoard({
  round,
  api,
  inactive,
  lives,
  reducedMotion,
}: GameBoardProps<WordSearchData>) {
  const { data } = round;
  const size = data.size;
  const [found, setFound] = useState<boolean[]>(() => data.words.map(() => false));
  const [hinted, setHinted] = useState<boolean[]>(() => data.words.map(() => false));
  const [hintsLeft, setHintsLeft] = useState(WS_MAX_HINTS);
  const [start, setStart] = useState<Cell | null>(null);
  const [wrongCells, setWrongCells] = useState<Set<string>>(() => new Set());
  const cellEls = useRef(new Map<string, HTMLButtonElement>());
  const startedRef = useRef(false);

  const foundOwner = new Map<string, number>();
  data.words.forEach((word, i) => {
    if (found[i]) for (const c of word.cells) foundOwner.set(cellKey(c), i);
  });
  const hintCells = new Set(
    data.words.filter((_, i) => hinted[i] && !found[i]).map((w) => cellKey(w.cells[0] as Cell)),
  );
  const remaining = found.filter((f) => !f).length;
  const firstOpen = data.words.findIndex((_, i) => !found[i]);

  useEffect(() => {
    api.setCurrentItem(firstOpen === -1 ? null : (data.words[firstOpen]?.itemId ?? null));
  }, [api, data.words, firstOpen]);

  // Pausa/fim cancelam a seleção em andamento (ajuste de estado durante o render, sem efeito).
  const [wasInactive, setWasInactive] = useState(inactive);
  if (wasInactive !== inactive) {
    setWasInactive(inactive);
    if (inactive) setStart(null);
  }

  useEffect(() => {
    if (wrongCells.size === 0) return;
    const timer = window.setTimeout(() => setWrongCells(new Set()), WS_WRONG_FLASH_MS);
    return () => window.clearTimeout(timer);
  }, [wrongCells]);

  const activate = (row: number, col: number) => {
    if (inactive) return;
    const cell = { row, col };
    if (!start) {
      setStart(cell);
      api.say("info", WS_START_SAY);
      api.announce(`Início: ${where(cell)}, letra ${letterAt(data, cell)}.`);
      return;
    }
    if (start.row === row && start.col === col) {
      setStart(null);
      api.announce("Seleção cancelada.");
      return;
    }
    setStart(null);
    const result = evaluateSelection(data, found, start, cell);
    const anchor = cellEls.current.get(cellKey(cell)) ?? null;
    switch (result.kind) {
      case "found": {
        const word = data.words[result.index]!;
        const left = remaining - 1;
        setFound((prev) => prev.map((f, i) => f || i === result.index));
        api.resolveItem(word.itemId, true, {
          say: `Achou ${word.en}!`,
          announce: `Achou ${word.en}, ${word.pt}. ${left === 0 ? "Todas encontradas!" : `Faltam ${left}.`}`,
          anchor,
        });
        return;
      }
      case "invalid":
        setWrongCells(new Set(result.cells.map(cellKey)));
        api.loseLife(null, {
          announce: `Não é uma palavra da lista. ${livesText(lives - 1)}.`,
          anchor,
        });
        return;
      case "not-straight":
        api.say("info", WS_NOT_STRAIGHT);
        api.announce(WS_NOT_STRAIGHT);
        return;
      default:
        return; // 1–2 letras ou palavra já achada: ignorado, sem custo
    }
  };

  const grid = useRovingGrid({ rows: size, cols: size, onActivate: activate });

  // Ao começar (fim da intro), o foco vai para a grade (1ª célula).
  useEffect(() => {
    if (inactive || startedRef.current) return;
    startedRef.current = true;
    grid.focusCell(grid.active.row, grid.active.col);
  }, [inactive, grid]);

  const applyHint = () => {
    if (inactive || hintsLeft <= 0) return;
    const index = nextHintIndex(data, found, hinted);
    if (index === null) return;
    const word = data.words[index]!;
    const first = word.cells[0] as Cell;
    setHinted((prev) => prev.map((h, i) => h || i === index));
    setHintsLeft((n) => n - 1);
    api.hintUsed();
    api.say("hint", `Uma ajudinha: a palavra de ${word.pt} começa aqui.`);
    api.announce(`Dica: a palavra de ${word.pt} começa na ${where(first)}.`);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (inactive || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "Escape" && start) {
      // Com início marcado, Esc cancela a seleção (o segundo Esc pausa, no motor).
      event.preventDefault();
      event.stopPropagation();
      setStart(null);
      api.announce("Seleção cancelada.");
    } else if (event.key === "d" || event.key === "D") {
      event.preventDefault();
      applyHint();
    }
  };

  const cellState = (cell: Cell): GameTileState => {
    const key = cellKey(cell);
    if (wrongCells.has(key)) return "wrong";
    if (start && start.row === cell.row && start.col === cell.col) return "selected";
    if (foundOwner.has(key)) return "correct";
    if (hintCells.has(key)) return "hint";
    return "front";
  };

  const cellLabel = (cell: Cell) => {
    const key = cellKey(cell);
    const parts = [`Linha ${cell.row + 1}, coluna ${cell.col + 1}, ${letterAt(data, cell)}`];
    const owner = foundOwner.get(key);
    if (owner !== undefined) parts.push(`parte de ${data.words[owner]!.en}, encontrada`);
    if (start && start.row === cell.row && start.col === cell.col) parts.push("início da seleção");
    if (hintCells.has(key)) parts.push("dica");
    return parts.join(", ");
  };

  return (
    <div
      className="flex flex-col gap-4 md:flex-row md:items-start"
      onKeyDown={onKeyDown}
      data-testid="word-search-board"
    >
      <div
        role="grid"
        aria-label={`Grade de letras, ${size} por ${size}`}
        className="mx-auto grid w-full max-w-[calc(7*var(--bt-size-game-cell-max)+12px)] gap-0.5 md:order-1"
      >
        {Array.from({ length: size }, (_, row) => (
          <div role="row" key={row} className="grid grid-cols-7 gap-0.5">
            {Array.from({ length: size }, (_, col) => {
              const cell = { row, col };
              const { ref, ...props } = grid.getCellProps(row, col);
              const state = cellState(cell);
              return (
                <div role="gridcell" key={col} className="aspect-square">
                  <GameTile
                    {...props}
                    ref={(el) => {
                      ref(el);
                      if (el) cellEls.current.set(cellKey(cell), el);
                      else cellEls.current.delete(cellKey(cell));
                    }}
                    shape="cell"
                    state={state}
                    reducedMotion={reducedMotion}
                    aria-label={cellLabel(cell)}
                    aria-disabled={inactive ? true : undefined}
                    onClick={() => activate(row, col)}
                    className="size-full min-w-0! uppercase"
                  >
                    <span aria-hidden="true" lang="en">
                      {letterAt(data, cell)}
                    </span>
                    {state === "hint" ? (
                      <Icon name="lightbulb" className="absolute top-0 left-0 scale-75" />
                    ) : null}
                  </GameTile>
                </div>
              );
            })}
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-2 md:order-2 md:w-48">
        <h2 className="sr-only">Palavras para encontrar</h2>
        <ul className="grid grid-cols-2 gap-x-3 gap-y-1 md:grid-cols-1">
          {data.words.map((word, i) => (
            <li key={word.itemId} className="flex min-h-7 items-center gap-1 type-body-sm text-fg">
              {found[i] ? (
                <Icon name="check" className="text-fg-success" />
              ) : (
                <EmojiImage code={word.emoji} label={word.pt} size="sm" decorative />
              )}
              <span>{word.pt}</span>
              {found[i] ? (
                <span lang="en" className="font-bold text-fg-success uppercase">
                  {word.en}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
        <ActionBar className="md:justify-start">
          <HintButton
            remaining={hintsLeft}
            onUse={applyHint}
            disabled={inactive || remaining === 0}
          />
        </ActionBar>
      </div>
    </div>
  );
}
