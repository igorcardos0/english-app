import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { ChatMessage } from "@/lib/chat/types";

import { ChatBubble } from "./chat-bubble";

const BASE: ChatMessage = {
  id: "m1",
  roomId: "r",
  senderId: "ana",
  body: "Look https://evil.example/x and <img src=x onerror=alert(1)>\nsecond line",
  createdAt: "2026-11-01T17:32:00Z",
  deletedAt: null,
};
const ANA = { name: "Ana", avatarKey: "avatar-02", removed: false };

describe("ChatBubble", () => {
  it("texto puro: URL e HTML aparecem literais, sem link (SR-FE-15)", () => {
    const { container } = render(
      <ChatBubble message={BASE} own={false} author={ANA} firstOfGroup menuItems={[]} />,
    );
    const article = screen.getByRole("article", { name: "Ana, 14:32" });
    expect(article).toHaveTextContent("https://evil.example/x");
    expect(article).toHaveTextContent("<img src=x onerror=alert(1)>");
    expect(container.querySelector("a")).toBeNull();
    expect(container.querySelector("img[src='x']")).toBeNull();
    const body = screen.getByText(/Look https/);
    expect(body).toHaveAttribute("lang", "en");
    expect(body).toHaveClass("whitespace-pre-wrap");
  });

  it("removida pela moderação", () => {
    render(
      <ChatBubble
        message={{ ...BASE, body: "", deletedAt: "2026-11-01T17:40:00Z" }}
        own={false}
        author={ANA}
        firstOfGroup
        menuItems={[]}
      />,
    );
    expect(screen.getByText("Mensagem removida pela moderação")).toBeInTheDocument();
  });

  it("autor removido mostra 'usuário removido'", () => {
    render(
      <ChatBubble
        message={{ ...BASE, senderId: null }}
        own={false}
        author={{ name: "x", avatarKey: "", removed: true }}
        firstOfGroup
        menuItems={[]}
      />,
    );
    expect(screen.getByRole("article", { name: "usuário removido, 14:32" })).toBeInTheDocument();
    expect(screen.getByAltText("Usuário removido")).toBeInTheDocument();
  });

  it("própria: Enviando… e falha com toque para tentar de novo", () => {
    const onRetry = vi.fn();
    const { rerender } = render(
      <ChatBubble
        message={{ ...BASE, status: "sending", clientId: "c1" }}
        own
        author={ANA}
        firstOfGroup
        menuItems={[]}
        onRetry={onRetry}
      />,
    );
    expect(screen.getByText("Enviando…")).toBeInTheDocument();
    expect(screen.getByRole("article", { name: "Você, 14:32" })).toBeInTheDocument();
    rerender(
      <ChatBubble
        message={{ ...BASE, status: "failed", clientId: "c1" }}
        own
        author={ANA}
        firstOfGroup
        menuItems={[]}
        onRetry={onRetry}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Não enviada. Toque para tentar de novo." }),
    );
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it("Menu da mensagem com nome único", () => {
    render(
      <ChatBubble
        message={BASE}
        own={false}
        author={ANA}
        firstOfGroup
        menuItems={[{ id: "copy", label: "Copiar texto", onSelect: () => {} }]}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Ações da mensagem de Ana, 14:32" }));
    expect(screen.getByRole("menuitem", { name: "Copiar texto" })).toBeInTheDocument();
  });
});
