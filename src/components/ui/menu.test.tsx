import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { Menu, type MenuItem } from "./menu";

function setup(overrides: Partial<MenuItem>[] = []) {
  const onCopy = vi.fn();
  const onReport = vi.fn();
  const onBlock = vi.fn();
  const base: MenuItem[] = [
    { id: "copy", label: "Copiar texto", glyph: "copy", onSelect: onCopy },
    { id: "report", label: "Denunciar mensagem", glyph: "flag", onSelect: onReport },
    { id: "block", label: "Bloquear Ana", glyph: "block", destructive: true, onSelect: onBlock },
  ];
  const items = base.map((item, i) => ({ ...item, ...overrides[i] }));
  render(<Menu label="Mais ações para Ana" items={items} />);
  const trigger = screen.getByRole("button", { name: "Mais ações para Ana" });
  return { trigger, onCopy, onReport, onBlock };
}

describe("Menu", () => {
  it("gatilho com aria-haspopup/aria-expanded; abre focando o 1º item", () => {
    const { trigger } = setup();
    expect(trigger).toHaveAttribute("aria-haspopup", "menu");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("menu")).toBeNull();

    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    const menu = screen.getByRole("menu", { name: "Mais ações para Ana" });
    expect(trigger).toHaveAttribute("aria-controls", menu.id);
    const items = screen.getAllByRole("menuitem");
    expect(items.map((i) => i.textContent)).toEqual([
      "Copiar texto",
      "Denunciar mensagem",
      "Bloquear Ana",
    ]);
    expect(items[0]).toHaveFocus();
    // Nome acessível = texto visível.
    expect(screen.getByRole("menuitem", { name: "Bloquear Ana" })).toHaveClass("text-fg-danger");
  });

  it("setas, Home, End e letra inicial movem o foco (com volta ao início)", () => {
    const { trigger } = setup();
    fireEvent.click(trigger);
    const menu = screen.getByRole("menu");
    const [copy, report, block] = screen.getAllByRole("menuitem");
    fireEvent.keyDown(menu, { key: "ArrowDown" });
    expect(report).toHaveFocus();
    fireEvent.keyDown(menu, { key: "ArrowDown" });
    fireEvent.keyDown(menu, { key: "ArrowDown" });
    expect(copy).toHaveFocus();
    fireEvent.keyDown(menu, { key: "ArrowUp" });
    expect(block).toHaveFocus();
    fireEvent.keyDown(menu, { key: "Home" });
    expect(copy).toHaveFocus();
    fireEvent.keyDown(menu, { key: "End" });
    expect(block).toHaveFocus();
    fireEvent.keyDown(menu, { key: "d" });
    expect(report).toHaveFocus();
  });

  it("↑ no gatilho abre focando o último item", () => {
    const { trigger } = setup();
    fireEvent.keyDown(trigger, { key: "ArrowUp" });
    expect(screen.getAllByRole("menuitem").at(-1)).toHaveFocus();
  });

  it("Esc fecha e devolve o foco ao gatilho", () => {
    const { trigger } = setup();
    fireEvent.click(trigger);
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  it("escolher um item fecha, devolve o foco e chama onSelect", () => {
    const { trigger, onReport } = setup();
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole("menuitem", { name: "Denunciar mensagem" }));
    expect(onReport).toHaveBeenCalledOnce();
    expect(screen.queryByRole("menu")).toBeNull();
    expect(trigger).toHaveFocus();
  });

  it("item desativado não dispara e é pulado pelas setas", () => {
    const { trigger, onReport } = setup([{}, { disabled: true }]);
    fireEvent.click(trigger);
    const menu = screen.getByRole("menu");
    const report = screen.getByRole("menuitem", { name: "Denunciar mensagem" });
    expect(report).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(report);
    expect(onReport).not.toHaveBeenCalled();
    fireEvent.keyDown(menu, { key: "ArrowDown" });
    expect(screen.getByRole("menuitem", { name: "Bloquear Ana" })).toHaveFocus();
  });

  it("toque fora fecha sem roubar o foco", () => {
    const { trigger } = setup();
    fireEvent.click(trigger);
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole("menu")).toBeNull();
  });
});
