"use client";

// Roving tabindex de grade (contrato O2-FE-02 §7.1; README › Atalhos): só a célula ativa tem tabIndex=0;
// setas movem sem passar da borda (pulando células desativadas), Home/End vão ao início/fim da linha,
// Espaço/Enter ativam. As teclas só valem com o foco numa célula da grade (WCAG 2.1.4).
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";

export type GridPosition = { row: number; col: number };

export type RovingGridOptions = {
  rows: number;
  cols: number;
  isCellDisabled?(row: number, col: number): boolean;
  onActivate?(row: number, col: number): void;
};

export type RovingCellProps = {
  ref: (el: HTMLElement | null) => void;
  tabIndex: 0 | -1;
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
  onFocus: () => void;
  "data-row": number;
  "data-col": number;
};

export type RovingGrid = {
  getCellProps(row: number, col: number): RovingCellProps;
  focusCell(row: number, col: number): void;
  active: GridPosition;
};

const key = (row: number, col: number) => `${row}:${col}`;

/** Primeira célula livre (ordem de leitura); {0,0} se todas estiverem desativadas. */
export function firstFreeCell(
  rows: number,
  cols: number,
  isCellDisabled?: (row: number, col: number) => boolean,
): GridPosition {
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      if (!isCellDisabled?.(r, c)) return { row: r, col: c };
    }
  }
  return { row: 0, col: 0 };
}

/**
 * Próxima posição a partir de `from` para a tecla dada, ou null se a tecla não é de navegação.
 * Pura (exportada para teste). Nunca passa da borda; células desativadas são puladas na direção do movimento.
 */
export function nextGridPosition(
  from: GridPosition,
  keyName: string,
  rows: number,
  cols: number,
  isCellDisabled?: (row: number, col: number) => boolean,
): GridPosition | null {
  const free = (r: number, c: number) => !isCellDisabled?.(r, c);
  const walk = (dr: number, dc: number): GridPosition => {
    let r = from.row + dr;
    let c = from.col + dc;
    while (r >= 0 && r < rows && c >= 0 && c < cols) {
      if (free(r, c)) return { row: r, col: c };
      r += dr;
      c += dc;
    }
    return from;
  };
  switch (keyName) {
    case "ArrowUp":
      return walk(-1, 0);
    case "ArrowDown":
      return walk(1, 0);
    case "ArrowLeft":
      return walk(0, -1);
    case "ArrowRight":
      return walk(0, 1);
    case "Home": {
      for (let c = 0; c < cols; c += 1) if (free(from.row, c)) return { row: from.row, col: c };
      return from;
    }
    case "End": {
      for (let c = cols - 1; c >= 0; c -= 1)
        if (free(from.row, c)) return { row: from.row, col: c };
      return from;
    }
    default:
      return null;
  }
}

export function useRovingGrid({
  rows,
  cols,
  isCellDisabled,
  onActivate,
}: RovingGridOptions): RovingGrid {
  const cells = useRef(new Map<string, HTMLElement>());
  const [active, setActive] = useState<GridPosition>(() =>
    firstFreeCell(rows, cols, isCellDisabled),
  );
  const optionsRef = useRef({ rows, cols, isCellDisabled, onActivate });
  useEffect(() => {
    optionsRef.current = { rows, cols, isCellDisabled, onActivate };
  });

  // Grade mudou de tamanho (ex.: nova rodada) ou a célula ativa ficou fora: volta para a 1ª livre.
  const outOfBounds = active.row >= rows || active.col >= cols;
  useEffect(() => {
    if (outOfBounds) setActive(firstFreeCell(rows, cols, optionsRef.current.isCellDisabled));
  }, [outOfBounds, rows, cols]);

  const focusCell = useCallback((row: number, col: number) => {
    setActive({ row, col });
    cells.current.get(key(row, col))?.focus();
  }, []);

  const getCellProps = useCallback(
    (row: number, col: number): RovingCellProps => ({
      ref: (el) => {
        if (el) cells.current.set(key(row, col), el);
        else cells.current.delete(key(row, col));
      },
      tabIndex: active.row === row && active.col === col ? 0 : -1,
      "data-row": row,
      "data-col": col,
      onFocus: () => {
        setActive((prev) => (prev.row === row && prev.col === col ? prev : { row, col }));
      },
      onKeyDown: (event) => {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        const opts = optionsRef.current;
        if (event.key === " " || event.key === "Enter") {
          event.preventDefault();
          if (!opts.isCellDisabled?.(row, col)) opts.onActivate?.(row, col);
          return;
        }
        const next = nextGridPosition(
          { row, col },
          event.key,
          opts.rows,
          opts.cols,
          opts.isCellDisabled,
        );
        if (!next) return;
        event.preventDefault();
        focusCell(next.row, next.col);
      },
    }),
    [active.row, active.col, focusCell],
  );

  return useMemo(() => ({ getCellProps, focusCell, active }), [getCellProps, focusCell, active]);
}
