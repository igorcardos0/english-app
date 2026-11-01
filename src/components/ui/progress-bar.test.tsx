import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ProgressBar } from "./progress-bar";

describe("ProgressBar", () => {
  it("expõe role progressbar com valores e texto padrão", () => {
    render(<ProgressBar value={3} max={10} label="Itens da partida" />);
    const bar = screen.getByRole("progressbar", { name: "Itens da partida" });
    expect(bar).toHaveAttribute("aria-valuenow", "3");
    expect(bar).toHaveAttribute("aria-valuemin", "0");
    expect(bar).toHaveAttribute("aria-valuemax", "10");
    expect(bar).toHaveAttribute("aria-valuetext", "3 de 10");
  });

  it("segmented desenha max segmentos e respeita valueText", () => {
    const { container } = render(
      <ProgressBar
        value={1}
        max={3}
        variant="segmented"
        label="Progresso da etapa"
        valueText="1 de 3 jogos feitos"
      />,
    );
    expect(screen.getByRole("progressbar")).toHaveAttribute(
      "aria-valuetext",
      "1 de 3 jogos feitos",
    );
    expect(container.querySelectorAll("[data-segment]")).toHaveLength(3);
    expect(container.querySelectorAll('[data-segment="filled"]')).toHaveLength(1);
  });

  it("limita o valor à faixa e trata max inválido", () => {
    const { rerender } = render(<ProgressBar value={15} max={10} label="x" />);
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "10");
    rerender(<ProgressBar value={-2} max={10} label="x" />);
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
    rerender(<ProgressBar value={2} max={0} label="x" />);
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
  });

  it("timer entra em alerta nos últimos 30 %", () => {
    const { rerender } = render(<ProgressBar value={8} max={10} variant="timer" label="Tempo" />);
    expect(screen.getByRole("progressbar")).not.toHaveAttribute("data-warning");
    rerender(<ProgressBar value={3} max={10} variant="timer" label="Tempo" />);
    expect(screen.getByRole("progressbar")).toHaveAttribute("data-warning");
  });

  it("success e default completo usam o preenchimento de sucesso", () => {
    const { container, rerender } = render(
      <ProgressBar value={2} max={4} variant="success" label="x" />,
    );
    expect(container.innerHTML).toContain("--bt-progress-fill-success");
    rerender(<ProgressBar value={4} max={4} label="x" size="md" />);
    expect(container.innerHTML).toContain("--bt-progress-fill-success");
  });
});
