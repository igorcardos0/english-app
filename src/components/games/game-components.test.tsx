import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ActionBar } from "./action-bar";
import { GameTile } from "./game-tile";
import { HintButton } from "./hint-button";
import { RevealAnswer } from "./reveal-answer";

describe("GameTile", () => {
  it("é um botão com estado e forma nos data-attributes", () => {
    render(
      <GameTile state="front" shape="card">
        apple
      </GameTile>,
    );
    const tile = screen.getByRole("button", { name: "apple" });
    expect(tile).toHaveAttribute("type", "button");
    expect(tile).toHaveAttribute("data-state", "front");
    expect(tile).toHaveAttribute("data-shape", "card");
  });

  it("back mostra o '?' e esconde a face", () => {
    render(
      <GameTile state="back" shape="card" aria-label="Carta 1, fechada">
        apple
      </GameTile>,
    );
    const tile = screen.getByRole("button", { name: "Carta 1, fechada" });
    expect(tile).toHaveTextContent("?");
    expect(tile).not.toHaveTextContent("apple");
  });

  it("correct e wrong trazem glifo (nunca só cor)", () => {
    const { container, rerender } = render(
      <GameTile state="correct" shape="option">
        dog
      </GameTile>,
    );
    expect(container.querySelector('[data-glyph="check"]')).not.toBeNull();
    rerender(
      <GameTile state="wrong" shape="option">
        dog
      </GameTile>,
    );
    expect(container.querySelector('[data-glyph="close"]')).not.toBeNull();
  });

  it("wrong treme só sem movimento reduzido", () => {
    const { rerender } = render(
      <GameTile state="wrong" shape="cell">
        A
      </GameTile>,
    );
    const shaking = screen.getByRole("button").className;
    rerender(
      <GameTile state="wrong" shape="cell" reducedMotion>
        A
      </GameTile>,
    );
    expect(screen.getByRole("button").className.length).toBeLessThan(shaking.length);
  });

  it("disabled usa aria-disabled e continua focável", () => {
    render(
      <GameTile state="disabled" shape="cell">
        B
      </GameTile>,
    );
    const tile = screen.getByRole("button", { name: "B" });
    expect(tile).toHaveAttribute("aria-disabled", "true");
    expect(tile).not.toBeDisabled();
  });

  it("aceita ref como prop (React 19) e corner", () => {
    let node: HTMLButtonElement | null = null;
    render(
      <GameTile
        state="correct"
        shape="option"
        corner={<span>1</span>}
        ref={(el) => {
          node = el;
        }}
      >
        cat
      </GameTile>,
    );
    expect(node).toBeInstanceOf(HTMLButtonElement);
    expect(screen.getByRole("button")).toHaveTextContent("1");
  });
});

describe("HintButton", () => {
  it("mostra 'Dica {k}' e chama onUse", () => {
    const onUse = vi.fn();
    render(<HintButton remaining={3} onUse={onUse} />);
    fireEvent.click(screen.getByRole("button", { name: "Dica 3" }));
    expect(onUse).toHaveBeenCalledTimes(1);
  });

  it("sem dicas fica desativado", () => {
    render(<HintButton remaining={0} onUse={() => {}} />);
    expect(screen.getByRole("button", { name: "Sem dicas" })).toBeDisabled();
  });

  it("disabled explícito desativa mesmo com dicas", () => {
    render(<HintButton remaining={2} onUse={() => {}} disabled />);
    expect(screen.getByRole("button", { name: "Dica 2" })).toBeDisabled();
  });
});

describe("RevealAnswer", () => {
  it("mostra a resposta com lang, foca 'Próxima' e chama as ações", () => {
    const onNext = vi.fn();
    const onReport = vi.fn();
    render(<RevealAnswer answer="kitchen" onNext={onNext} onReport={onReport} />);
    expect(screen.getByText("kitchen")).toHaveAttribute("lang", "en");
    const next = screen.getByRole("button", { name: "Próxima" });
    expect(next).toHaveFocus();
    fireEvent.click(next);
    fireEvent.click(screen.getByRole("button", { name: "Reportar erro" }));
    expect(onNext).toHaveBeenCalledTimes(1);
    expect(onReport).toHaveBeenCalledTimes(1);
  });

  it("aceita rótulo e idioma próprios", () => {
    render(
      <RevealAnswer
        answer="cozinha"
        lang="pt"
        nextLabel="Ver resultado"
        onNext={() => {}}
        onReport={() => {}}
      />,
    );
    expect(screen.getByText("cozinha")).toHaveAttribute("lang", "pt-BR");
    expect(screen.getByRole("button", { name: "Ver resultado" })).toBeInTheDocument();
  });
});

describe("ActionBar", () => {
  it("é um grupo rotulado", () => {
    render(
      <ActionBar>
        <button type="button">Verificar</button>
      </ActionBar>,
    );
    expect(screen.getByRole("group", { name: "Ações do jogo" })).toContainElement(
      screen.getByRole("button", { name: "Verificar" }),
    );
  });
});
