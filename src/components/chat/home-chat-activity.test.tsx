import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ action: vi.fn() }));
vi.mock("@/lib/chat/actions", () => ({ getChatUnreadAction: mocks.action }));

const { HomeChatActivity, homeChatText } = await import("./home-chat-activity");
const { resetChatUnreadForTests } = await import("./use-chat-unread");

const rooms = [
  { id: "g", kind: "general" as const, title: "Geral", unreadCount: 3 },
  { id: "t", kind: "class" as const, title: "Relâmpago", unreadCount: 0 },
  { id: "d", kind: "direct" as const, title: "Ana", unreadCount: 100 },
];

beforeEach(() => {
  resetChatUnreadForTests();
  mocks.action.mockReset().mockResolvedValue({ ok: false });
});

describe("homeChatText (card Chat do Início)", () => {
  it("usa a contagem do servidor antes do estado da aba, com 99+ no teto", () => {
    expect(homeChatText(rooms, null)).toBe(
      "99+ novas na conversa com Ana e mais 3 em outras conversas.",
    );
    expect(homeChatText(rooms, { g: 1 })).toBe("1 nova na sala geral.");
    expect(homeChatText(rooms, {})).toBe(
      "Nenhuma mensagem nova. Pratique inglês conversando com outros alunos.",
    );
  });

  it("renderiza a frase do servidor já no 1º render (sem esperar a hidratação)", () => {
    render(<HomeChatActivity rooms={rooms} />);
    expect(screen.getByText(/99\+ novas na conversa com Ana/)).toBeInTheDocument();
  });
});
