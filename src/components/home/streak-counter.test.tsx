import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { StreakCounter, streakLabel } from "./streak-counter";

describe("StreakCounter (Início, RF-04)", () => {
  it("rótulo diz a sequência e se já jogou hoje (estado nunca só por cor)", () => {
    expect(streakLabel(12, true)).toBe("Sequência de 12 dias. Você já jogou hoje.");
    expect(streakLabel(1, false)).toBe("Sequência de 1 dia. Você ainda não jogou hoje.");
    expect(streakLabel(0, false)).toBe("Sequência de 0 dias.");
  });

  it("mostra o número e o ponto de aviso só quando a sequência está pendente", () => {
    const { container, rerender } = render(<StreakCounter days={5} playedToday={false} />);
    expect(screen.getByRole("img", { name: /Sequência de 5 dias/ })).toHaveTextContent("5");
    expect(container.querySelector(".bg-warning")).not.toBeNull();

    rerender(<StreakCounter days={5} playedToday />);
    expect(container.querySelector(".bg-warning")).toBeNull();

    rerender(<StreakCounter days={-3} playedToday={false} />);
    expect(screen.getByRole("img", { name: "Sequência de 0 dias." })).toHaveTextContent("0");
    expect(container.querySelector(".bg-warning")).toBeNull();
  });
});
