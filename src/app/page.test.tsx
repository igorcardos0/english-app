import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import MarketingLayout from "./(marketing)/layout";
import LandingPage from "./(marketing)/page";

function renderLanding() {
  return render(
    <MarketingLayout>
      <LandingPage />
    </MarketingLayout>,
  );
}

describe("Landing (/)", () => {
  it("has a single h1 with the hero headline", () => {
    renderLanding();
    const headings = screen.getAllByRole("heading", { level: 1 });
    expect(headings).toHaveLength(1);
    expect(headings[0]).toHaveTextContent("Inglês de verdade, um bit por dia.");
  });

  it("sends every 'Começar grátis' CTA to /cadastrar", () => {
    renderLanding();
    const ctas = screen.getAllByRole("link", { name: /Começar grátis/ });
    expect(ctas.length).toBeGreaterThanOrEqual(2);
    for (const cta of ctas) expect(cta).toHaveAttribute("href", "/cadastrar");
  });

  it("links the class-code CTA and 'Entrar'", () => {
    renderLanding();
    expect(screen.getByRole("link", { name: "Tenho um código de turma" })).toHaveAttribute(
      "href",
      "/cadastrar?foco=codigo",
    );
    const header = screen.getByRole("banner");
    expect(within(header).getByRole("link", { name: "Entrar" })).toHaveAttribute("href", "/entrar");
  });

  it("has landmarks, the skip link and the footer links", () => {
    renderLanding();
    expect(screen.getByRole("link", { name: "Pular para o conteúdo" })).toHaveAttribute(
      "href",
      "#conteudo",
    );
    expect(screen.getByRole("main")).toHaveAttribute("id", "conteudo");
    const footer = screen.getByRole("contentinfo");
    expect(within(footer).getByRole("link", { name: "Termos de uso" })).toHaveAttribute(
      "href",
      "/termos",
    );
    expect(within(footer).getByRole("link", { name: "Política de privacidade" })).toHaveAttribute(
      "href",
      "/privacidade",
    );
    expect(within(footer).getByRole("link", { name: /Twemoji \(CC BY 4\.0\)/ })).toHaveAttribute(
      "rel",
      "noopener noreferrer",
    );
    expect(within(footer).getByText("© 2026 BitEnglish")).toBeInTheDocument();
  });

  it("shows the 12 games, the 3 steps and the 6 FAQ items", () => {
    renderLanding();
    const games = screen
      .getByRole("heading", { level: 2, name: "12 jogos para não esquecer" })
      .closest("section");
    expect(games).not.toBeNull();
    expect(within(games as HTMLElement).getAllByRole("listitem")).toHaveLength(12);
    const steps = screen
      .getByRole("heading", { level: 2, name: "Como funciona" })
      .closest("section");
    expect(within(steps as HTMLElement).getAllByRole("listitem")).toHaveLength(3);
    const faq = screen
      .getByRole("heading", { level: 2, name: "Perguntas frequentes" })
      .closest("section");
    expect((faq as HTMLElement).querySelectorAll("details")).toHaveLength(6);
  });

  it("keeps the hero preview out of the tab order and the accessibility tree", () => {
    renderLanding();
    const preview = screen.getByRole("img", { name: /Prévia do app/ });
    expect(preview.querySelector("[inert]")).not.toBeNull();
    expect(within(preview).queryAllByRole("link")).toHaveLength(0);
  });

  it("does not mention Premium, trial or voice", () => {
    const { container } = renderLanding();
    expect(container.textContent).not.toMatch(/premium|trial|teste grátis|voz/i);
  });
});
