import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { TabPanel, Tabs } from "./tabs";

const ITEMS = [
  { value: "alunos", label: "Alunos" },
  { value: "progresso", label: "Progresso" },
  { value: "configuracoes", label: "Configurações" },
] as const;

type Value = (typeof ITEMS)[number]["value"];

function Harness() {
  const [value, setValue] = useState<Value>("alunos");
  return (
    <>
      <Tabs
        label="Seções da turma"
        idPrefix="t"
        items={ITEMS}
        value={value}
        onValueChange={setValue}
      />
      {ITEMS.map((item) => (
        <TabPanel key={item.value} idPrefix="t" value={item.value} active={value === item.value}>
          Painel {item.label}
        </TabPanel>
      ))}
    </>
  );
}

describe("Tabs", () => {
  it("exposes tablist/tab/tabpanel with stable ids and roving tabindex", () => {
    render(<Harness />);
    expect(screen.getByRole("tablist", { name: "Seções da turma" })).toBeInTheDocument();
    const tab = screen.getByRole("tab", { name: "Alunos" });
    expect(tab).toHaveAttribute("id", "t-tab-alunos");
    expect(tab).toHaveAttribute("aria-selected", "true");
    expect(tab).toHaveAttribute("aria-controls", "t-panel-alunos");
    expect(tab).toHaveAttribute("tabindex", "0");
    expect(screen.getByRole("tab", { name: "Progresso" })).toHaveAttribute("tabindex", "-1");
    const panel = screen.getByRole("tabpanel", { name: "Alunos" });
    expect(panel).toHaveAttribute("id", "t-panel-alunos");
    expect(screen.queryByText("Painel Progresso")).not.toBeVisible();
  });

  it("moves with arrows (wrapping), Home and End, activating automatically", () => {
    render(<Harness />);
    const alunos = screen.getByRole("tab", { name: "Alunos" });
    alunos.focus();
    fireEvent.keyDown(alunos, { key: "ArrowRight" });
    const progresso = screen.getByRole("tab", { name: "Progresso" });
    expect(progresso).toHaveAttribute("aria-selected", "true");
    expect(progresso).toHaveFocus();
    expect(screen.getByText("Painel Progresso")).toBeVisible();

    fireEvent.keyDown(progresso, { key: "End" });
    expect(screen.getByRole("tab", { name: "Configurações" })).toHaveFocus();
    fireEvent.keyDown(screen.getByRole("tab", { name: "Configurações" }), { key: "ArrowRight" });
    expect(screen.getByRole("tab", { name: "Alunos" })).toHaveFocus();
    fireEvent.keyDown(screen.getByRole("tab", { name: "Alunos" }), { key: "ArrowLeft" });
    expect(screen.getByRole("tab", { name: "Configurações" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    fireEvent.keyDown(screen.getByRole("tab", { name: "Configurações" }), { key: "Home" });
    expect(screen.getByRole("tab", { name: "Alunos" })).toHaveAttribute("aria-selected", "true");
  });

  it("selects on click", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("tab", { name: "Configurações" }));
    expect(screen.getByRole("tabpanel", { name: "Configurações" })).toBeVisible();
  });
});
