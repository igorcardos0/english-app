import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { firstFreeCell, nextGridPosition, useRovingGrid } from "./use-roving-grid";

function Grid({
  rows,
  cols,
  disabled = [],
  onActivate,
}: {
  rows: number;
  cols: number;
  disabled?: string[];
  onActivate?: (r: number, c: number) => void;
}) {
  const isCellDisabled = (r: number, c: number) => disabled.includes(`${r}:${c}`);
  const grid = useRovingGrid({ rows, cols, isCellDisabled, onActivate });
  return (
    <div role="grid">
      {Array.from({ length: rows }, (_, r) => (
        <div role="row" key={r}>
          {Array.from({ length: cols }, (_, c) => (
            <button key={c} type="button" {...grid.getCellProps(r, c)}>
              {`${r}:${c}`}
            </button>
          ))}
        </div>
      ))}
      <output data-testid="active">{`${grid.active.row}:${grid.active.col}`}</output>
    </div>
  );
}

describe("nextGridPosition / firstFreeCell", () => {
  it("não passa da borda", () => {
    expect(nextGridPosition({ row: 0, col: 0 }, "ArrowUp", 3, 3)).toEqual({ row: 0, col: 0 });
    expect(nextGridPosition({ row: 2, col: 2 }, "ArrowRight", 3, 3)).toEqual({ row: 2, col: 2 });
    expect(nextGridPosition({ row: 1, col: 1 }, "ArrowDown", 3, 3)).toEqual({ row: 2, col: 1 });
    expect(nextGridPosition({ row: 1, col: 1 }, "ArrowLeft", 3, 3)).toEqual({ row: 1, col: 0 });
  });

  it("pula células desativadas e Home/End vão à 1ª/última livre da linha", () => {
    const dis = (r: number, c: number) => r === 0 && (c === 1 || c === 0);
    expect(nextGridPosition({ row: 0, col: 2 }, "ArrowLeft", 3, 3, dis)).toEqual({
      row: 0,
      col: 2,
    });
    expect(nextGridPosition({ row: 0, col: 2 }, "Home", 3, 3, dis)).toEqual({ row: 0, col: 2 });
    expect(nextGridPosition({ row: 1, col: 0 }, "End", 3, 3)).toEqual({ row: 1, col: 2 });
    expect(nextGridPosition({ row: 1, col: 0 }, "Home", 3, 3, () => true)).toEqual({
      row: 1,
      col: 0,
    });
    expect(nextGridPosition({ row: 1, col: 0 }, "End", 3, 3, () => true)).toEqual({
      row: 1,
      col: 0,
    });
    expect(nextGridPosition({ row: 0, col: 0 }, "a", 3, 3)).toBeNull();
    expect(firstFreeCell(2, 2, dis)).toEqual({ row: 1, col: 0 });
    expect(firstFreeCell(2, 2, () => true)).toEqual({ row: 0, col: 0 });
  });
});

describe("useRovingGrid", () => {
  it("só a célula ativa entra no Tab; setas movem o foco", () => {
    render(<Grid rows={2} cols={3} />);
    const first = screen.getByRole("button", { name: "0:0" });
    expect(first).toHaveAttribute("tabindex", "0");
    expect(screen.getByRole("button", { name: "0:1" })).toHaveAttribute("tabindex", "-1");
    first.focus();
    fireEvent.keyDown(first, { key: "ArrowRight" });
    expect(screen.getByRole("button", { name: "0:1" })).toHaveFocus();
    fireEvent.keyDown(document.activeElement as Element, { key: "ArrowDown" });
    expect(screen.getByRole("button", { name: "1:1" })).toHaveFocus();
    expect(screen.getByTestId("active")).toHaveTextContent("1:1");
    fireEvent.keyDown(document.activeElement as Element, { key: "End" });
    expect(screen.getByRole("button", { name: "1:2" })).toHaveFocus();
    expect(screen.getByRole("button", { name: "1:2" })).toHaveAttribute("tabindex", "0");
  });

  it("Espaço/Enter ativam a célula livre; desativada não ativa", () => {
    const onActivate = vi.fn();
    render(<Grid rows={1} cols={3} disabled={["0:2"]} onActivate={onActivate} />);
    const cell = screen.getByRole("button", { name: "0:1" });
    fireEvent.keyDown(cell, { key: " " });
    fireEvent.keyDown(cell, { key: "Enter" });
    expect(onActivate).toHaveBeenCalledTimes(2);
    expect(onActivate).toHaveBeenCalledWith(0, 1);
    fireEvent.keyDown(screen.getByRole("button", { name: "0:2" }), { key: "Enter" });
    expect(onActivate).toHaveBeenCalledTimes(2);
  });

  it("começa na 1ª célula livre, foco por clique atualiza a ativa e modificadores são ignorados", () => {
    render(<Grid rows={1} cols={3} disabled={["0:0"]} />);
    expect(screen.getByRole("button", { name: "0:1" })).toHaveAttribute("tabindex", "0");
    const last = screen.getByRole("button", { name: "0:2" });
    fireEvent.focus(last);
    expect(screen.getByTestId("active")).toHaveTextContent("0:2");
    fireEvent.keyDown(last, { key: "ArrowLeft", ctrlKey: true });
    expect(screen.getByTestId("active")).toHaveTextContent("0:2");
  });

  it("grade encolheu: volta para a 1ª livre", () => {
    const { rerender } = render(<Grid rows={2} cols={2} />);
    const cell = screen.getByRole("button", { name: "1:1" });
    fireEvent.focus(cell);
    rerender(<Grid rows={1} cols={1} />);
    expect(screen.getByTestId("active")).toHaveTextContent("0:0");
  });
});
