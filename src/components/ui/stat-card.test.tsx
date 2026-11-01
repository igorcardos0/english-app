import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { StatCard } from "./stat-card";

describe("StatCard", () => {
  it("reads number and label together and hides the icon", () => {
    const { container } = render(
      <StatCard icon={<span data-testid="icon">*</span>} value="12" label="sequência atual" />,
    );
    const paragraph = container.querySelector("p");
    expect(paragraph).toHaveTextContent("12, sequência atual");
    expect(screen.getByTestId("icon").parentElement).toHaveAttribute("aria-hidden", "true");
  });

  it("describes the number with the optional hint", () => {
    const { container } = render(
      <StatCard icon={null} value={3} label="palavras aprendidas" hint="Definição." />,
    );
    const paragraph = container.querySelector("p") as HTMLElement;
    expect(paragraph).toHaveAccessibleDescription("Definição.");
  });

  it("is not interactive", () => {
    render(<StatCard icon={null} value={0} label="etapas concluídas" />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
  });
});
