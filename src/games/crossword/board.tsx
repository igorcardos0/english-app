"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";

import { GameTile, type GameTileState } from "@/components/games/game-tile";
import { HintButton } from "@/components/games/hint-button";
import { LetterKeyboard, letterFromKeyEvent } from "@/components/games/letter-keyboard";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { IconButton } from "@/components/ui/icon-button";
import { livesText } from "@/games/engine/logic";
import type { GameBoardProps } from "@/games/engine/types";
import { cn } from "@/lib/utils/cn";

import {
  applyCrosswordHint,
  backspace,
  checkEntry,
  CW_MAX_HINTS,
  directionPt,
  entriesAt,
  entryLetters,
  initialCrosswordState,
  isBlock,
  isEntryFilled,
  moveCursor,
  revealTranslation,
  selectCell,
  selectEntry,
  stepEntry,
  toggleDirection,
  typeLetter,
  type Cell,
  type CrosswordData,
  type CrosswordState,
} from "./logic";

const keyOf = (c: Cell) => `${c.row},${c.col}`;
const listPositions = (positions: readonly number[]) => {
  const list = positions.map(String);
  const joined =
    list.length <= 1 ? list.join("") : `${list.slice(0, -1).join(", ")} e ${list.at(-1)}`;
  return `${list.length > 1 ? "letras" : "letra"} ${joined}`;
};

const GRID_COLS: Record<number, string> = {
  1: "grid-cols-1",
  2: "grid-cols-2",
  3: "grid-cols-3",
  4: "grid-cols-4",
  5: "grid-cols-5",
  6: "grid-cols-6",
  7: "grid-cols-7",
};

const ARROWS: Record<string, readonly [number, number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

function entryIntro(data: CrosswordData, state: CrosswordState, index: number): string {
  const entry = data.entries[index];
  if (!entry) return "";
  const filled = entryLetters(data, state, index).filter((l) => l !== null).length;
  return `${entry.number} ${directionPt(entry.direction)}, ${entry.length} letras: ${entry.clue}. ${filled} de ${entry.length} preenchidas.`;
}

/** Tabuleiro das Palavras cruzadas (crossword.md): layout pré-gerado, verificação por palavra, teclado da tela. */
export function CrosswordBoard({
  round,
  api,
  inactive,
  lives,
  reducedMotion,
}: GameBoardProps<CrosswordData>) {
  const { data } = round;
  const [state, setState] = useState<CrosswordState>(() => initialCrosswordState(data));
  const [hintsLeft, setHintsLeft] = useState(CW_MAX_HINTS);
  const [showClues, setShowClues] = useState(false);
  const gridRef = useRef<HTMLDivElement>(null);
  const cellEls = useRef(new Map<string, HTMLButtonElement>());
  const startedRef = useRef(false);
  const entry = data.entries[state.active]!;
  const open = state.status[state.active] === "open";
  const filled = isEntryFilled(data, state, state.active);
  const activeCells = new Set(entry.cells.map(keyOf));

  useEffect(() => {
    api.setCurrentItem(data.entries[state.active]?.itemId ?? null);
  }, [api, data.entries, state.active]);

  // Anuncia a palavra selecionada quando ela muda (não a cada letra).
  const lastAnnounced = useRef<number | null>(null);
  useEffect(() => {
    if (inactive || lastAnnounced.current === state.active) return;
    lastAnnounced.current = state.active;
    api.announce(entryIntro(data, state, state.active));
  }, [api, data, inactive, state]);

  // Cursor mudou com o foco na grade → o foco acompanha (roving tabindex próprio: o cursor é a única parada de Tab).
  useEffect(() => {
    const gridEl = gridRef.current;
    if (!gridEl || !gridEl.contains(document.activeElement)) return;
    cellEls.current.get(keyOf(state.cursor))?.focus({ preventScroll: false });
  }, [state.cursor]);

  // Ao começar a partida, foco na célula atual.
  useEffect(() => {
    if (inactive || startedRef.current) return;
    startedRef.current = true;
    cellEls.current.get(keyOf(state.cursor))?.focus();
  }, [inactive, state.cursor]);

  const verify = () => {
    if (inactive || !open || !filled) return;
    const result = checkEntry(data, state, state.active);
    const anchor = cellEls.current.get(keyOf(entry.cells[0] as Cell)) ?? null;
    if (result.result === "correct") {
      setState(stepEntry(data, result.state, 1));
      api.resolveItem(entry.itemId, true, {
        say: "Mandou bem!",
        announce: `Certo! ${entry.en}, ${entry.pt}.`,
        anchor,
      });
    } else if (result.result === "wrong") {
      setState(result.state);
      api.loseLife(entry.itemId, {
        say: "Algumas letras não batem. Ajuste e verifique de novo.",
        announce: `Errado: ${listPositions(result.wrongPositions)} não batem. ${livesText(lives - 1)}.`,
        anchor,
      });
    } else if (result.result === "revealed") {
      setState(stepEntry(data, result.state, 1));
      api.resolveItem(entry.itemId, false, {
        answer: entry.en,
        say: "Essa vai revelada. Bora para a próxima.",
        announce: `A palavra era ${entry.en}.`,
        anchor,
      });
    }
  };

  const type = (letter: string) => {
    if (inactive || !open) return;
    const next = typeLetter(data, state, letter);
    if (next !== state) {
      setState(next);
      api.announce(`${letter}.`);
    }
  };

  const erase = () => {
    if (inactive) return;
    setState(backspace(data, state));
  };

  const applyHint = () => {
    if (inactive || hintsLeft <= 0) return;
    const hint = applyCrosswordHint(data, state);
    if (!hint) return;
    setState(hint.state);
    setHintsLeft((n) => n - 1);
    api.hintUsed();
    api.announce(`Dica: letra ${hint.position} é ${hint.letter}.`);
  };

  const showTranslation = () => {
    if (inactive || state.translated[state.active] || hintsLeft <= 0) return;
    setState(revealTranslation(state, state.active));
    setHintsLeft((n) => n - 1);
    api.hintUsed();
    api.announce(`Em português: ${entry.pt}.`);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (inactive || event.altKey || event.ctrlKey || event.metaKey) return;
    const inGrid = gridRef.current?.contains(event.target as Node) ?? false;
    const letter = letterFromKeyEvent(event.nativeEvent);
    if (letter) {
      event.preventDefault();
      type(letter);
      return;
    }
    if (event.key === "Backspace") {
      event.preventDefault();
      erase();
      return;
    }
    if (event.key === "Enter" && (inGrid || !(event.target instanceof HTMLButtonElement))) {
      event.preventDefault();
      verify();
      return;
    }
    if (!inGrid) return;
    const arrow = ARROWS[event.key];
    if (arrow) {
      event.preventDefault();
      setState(moveCursor(data, state, arrow[0], arrow[1]));
    } else if (event.key === " ") {
      event.preventDefault();
      setState(toggleDirection(data, state));
    } else if (event.key === "Tab") {
      // Tab / Shift+Tab: próxima/anterior pista aberta; na última (ou primeira) sai da grade normalmente.
      const n = data.entries.length;
      const order = event.shiftKey
        ? Array.from({ length: state.active }, (_, k) => state.active - 1 - k)
        : Array.from({ length: n - state.active - 1 }, (_, k) => state.active + 1 + k);
      const target = order.find((i) => state.status[i] === "open");
      if (target !== undefined) {
        event.preventDefault();
        setState(selectEntry(data, state, target));
      }
    }
  };

  const cellState = (cell: Cell): GameTileState => {
    const [r, c] = [cell.row, cell.col];
    if (state.wrong[r]?.[c]) return "wrong";
    if (state.hinted[r]?.[c]) return "hint";
    if (state.locked[r]?.[c]) return "correct";
    return "front";
  };

  const cellLabel = (cell: Cell, startNumber: number | undefined) => {
    const here = entriesAt(data, cell);
    const index = here.includes(state.active) ? state.active : (here[0] as number);
    const e = data.entries[index]!;
    const pos = e.cells.findIndex((c) => c.row === cell.row && c.col === cell.col) + 1;
    const letter = state.letters[cell.row]?.[cell.col];
    const extra = state.wrong[cell.row]?.[cell.col]
      ? ", errada"
      : state.hinted[cell.row]?.[cell.col]
        ? ", dica"
        : "";
    // O número visível da célula (início de pista) entra no nome (WCAG 2.5.3 Label in Name).
    const start =
      startNumber !== undefined && startNumber !== e.number ? `início da ${startNumber}, ` : "";
    return `${start}Linha ${cell.row + 1}, coluna ${cell.col + 1}, ${e.number} ${directionPt(e.direction)} letra ${pos} de ${e.length}, ${letter ?? "vazia"}${extra}`;
  };

  const numberAt = new Map<string, number>();
  for (const e of data.entries) numberAt.set(keyOf(e.cells[0] as Cell), e.number);

  return (
    <div className="flex flex-col gap-3" onKeyDown={onKeyDown} data-testid="crossword-board">
      <div
        ref={gridRef}
        role="grid"
        aria-label={`Palavras cruzadas, ${data.rows} por ${data.cols}`}
        className="mx-auto flex w-full max-w-[calc(7*var(--bt-size-game-cell-max)+12px)] flex-col gap-0.5"
      >
        {Array.from({ length: data.rows }, (_, row) => (
          <div role="row" key={row} className={cn("grid gap-0.5", GRID_COLS[data.cols])}>
            {Array.from({ length: data.cols }, (_, col) => {
              const cell = { row, col };
              const key = keyOf(cell);
              if (isBlock(data, cell)) {
                return (
                  <div
                    role="gridcell"
                    key={col}
                    aria-label="bloqueio"
                    className="aspect-square rounded-sm bg-surface-sunken"
                  />
                );
              }
              const isCursor = state.cursor.row === row && state.cursor.col === col;
              const tileState = cellState(cell);
              const number = numberAt.get(key);
              return (
                <div role="gridcell" key={col} className="aspect-square">
                  <GameTile
                    ref={(el) => {
                      if (el) cellEls.current.set(key, el);
                      else cellEls.current.delete(key);
                    }}
                    shape="cell"
                    state={tileState}
                    reducedMotion={reducedMotion}
                    tabIndex={isCursor ? 0 : -1}
                    aria-label={cellLabel(cell, number)}
                    // Número da pista por CSS (::before): o nome acessível já o traz e o texto visível da célula
                    // fica só a letra (axe label-content-name-mismatch concatenava "3b" e não achava no nome).
                    data-number={number}
                    aria-current={isCursor ? "location" : undefined}
                    onClick={() => !inactive && setState(selectCell(data, state, cell))}
                    className={cn(
                      "size-full min-w-0! uppercase",
                      number !== undefined &&
                        "before:absolute before:top-0 before:left-0.5 before:type-caption before:leading-none before:content-[attr(data-number)]",
                      tileState === "front" && activeCells.has(key) && "bg-brand-subtle",
                      isCursor &&
                        "ring-(length:--bt-border-width-pixel) ring-line-brand ring-inset",
                    )}
                  >
                    <span aria-hidden="true" lang="en">
                      {state.letters[row]?.[col] ?? ""}
                    </span>
                  </GameTile>
                </div>
              );
            })}
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-2 rounded-md border-pixel border-strong bg-surface p-2">
        <div className="flex items-center gap-1">
          <IconButton
            label="Pista anterior"
            glyph="chevron-left"
            onClick={() => !inactive && setState(stepEntry(data, state, -1))}
          />
          <p className="min-w-0 flex-1 type-body-sm text-fg">
            <span className="font-bold">
              {entry.number} {entry.direction === "across" ? "→" : "↓"}
            </span>{" "}
            <span lang="en">{entry.clue}</span>
            {state.translated[state.active] ? (
              <span className="block text-fg-muted">Em português: {entry.pt}</span>
            ) : null}
          </p>
          <IconButton
            label="Próxima pista"
            glyph="chevron-right"
            onClick={() => !inactive && setState(stepEntry(data, state, 1))}
          />
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <HintButton remaining={hintsLeft} onUse={applyHint} disabled={inactive || !open} />
          <Button
            variant="ghost"
            size="sm"
            onClick={showTranslation}
            disabled={inactive || state.translated[state.active] || hintsLeft <= 0}
          >
            Ver tradução
          </Button>
          <Button size="sm" onClick={verify} disabled={inactive || !open || !filled}>
            Verificar palavra
          </Button>
        </div>
      </div>

      <LetterKeyboard
        onKey={type}
        onBackspace={erase}
        disabled={inactive || !open}
        reducedMotion={reducedMotion}
      />

      <div className="flex flex-col gap-2">
        <Button
          variant="ghost"
          size="sm"
          iconStart="clipboard-list"
          aria-expanded={showClues}
          onClick={() => setShowClues((v) => !v)}
          className="self-start"
        >
          Todas as pistas
        </Button>
        {showClues ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {(["across", "down"] as const).map((direction) => (
              <section
                key={direction}
                aria-label={direction === "across" ? "Horizontais" : "Verticais"}
              >
                <h2 className="type-label text-fg">
                  {direction === "across" ? "Horizontais" : "Verticais"}
                </h2>
                <ul className="flex flex-col">
                  {data.entries.map((e, i) =>
                    e.direction === direction ? (
                      <li key={e.itemId}>
                        <button
                          type="button"
                          onClick={() => !inactive && setState(selectEntry(data, state, i))}
                          className="flex min-h-touch-target w-full items-center gap-2 rounded-sm px-2 text-left type-body-sm text-fg hover:bg-surface-sunken"
                        >
                          <span className="font-bold">{e.number}</span>
                          <span lang="en" className="flex-1">
                            {e.clue}
                          </span>
                          {state.status[i] !== "open" ? (
                            <Icon name="check" className="text-fg-success" />
                          ) : null}
                        </button>
                      </li>
                    ) : null,
                  )}
                </ul>
              </section>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
