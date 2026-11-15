import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ action: vi.fn() }));
vi.mock("@/lib/chat/actions", () => ({ getChatUnreadAction: mocks.action }));

const {
  markChatRoomRead,
  refreshChatUnread,
  resetChatUnreadForTests,
  seedChatUnread,
  setOpenChatRoom,
  useChatUnread,
} = await import("./use-chat-unread");

beforeEach(() => {
  resetChatUnreadForTests();
  window.localStorage.clear();
  mocks.action.mockReset().mockResolvedValue({ ok: true, perRoom: { geral: 100, dm: 2 } });
});

describe("useChatUnread (não lidas do servidor, sem localStorage)", () => {
  it("busca no servidor ao montar e soma as salas", async () => {
    const { result } = renderHook(() => useChatUnread());
    expect(result.current).toBeNull();
    await waitFor(() => expect(result.current?.total).toBe(102));
    expect(result.current?.perRoom).toEqual({ geral: 100, dm: 2 });
    expect(mocks.action).toHaveBeenCalledTimes(1);
    expect(mocks.action).toHaveBeenCalledWith();
  });

  it("apaga as chaves do modelo antigo e não grava nada no aparelho", async () => {
    window.localStorage.setItem("bt-chat-last-seen", "{}");
    window.localStorage.setItem("bt-chat-unread", "{}");
    const { result } = renderHook(() => useChatUnread());
    await waitFor(() => expect(result.current).not.toBeNull());
    expect(window.localStorage.length).toBe(0);
  });

  it("semeio do RSC dispensa a consulta por 30 s; force consulta de novo", async () => {
    act(() => seedChatUnread({ geral: 4 }));
    const { result } = renderHook(() => useChatUnread());
    expect(result.current?.total).toBe(4);
    expect(mocks.action).not.toHaveBeenCalled();
    await act(async () => {
      refreshChatUnread({ force: true });
    });
    await waitFor(() => expect(result.current?.total).toBe(102));
  });

  it("sala lida sai na hora; a sala aberta conta 0 mesmo numa recontagem", async () => {
    const { result } = renderHook(() => useChatUnread());
    await waitFor(() => expect(result.current?.total).toBe(102));
    act(() => markChatRoomRead("dm"));
    expect(result.current?.perRoom).toEqual({ geral: 100 });
    act(() => setOpenChatRoom("geral"));
    expect(result.current?.total).toBe(0);
    mocks.action.mockResolvedValue({ ok: true, perRoom: { geral: 7, dm: 1 } });
    await act(async () => {
      refreshChatUnread({ force: true });
    });
    await waitFor(() => expect(result.current?.perRoom).toEqual({ dm: 1 }));
    act(() => setOpenChatRoom(null));
  });

  it("falha do servidor mantém o que havia", async () => {
    act(() => seedChatUnread({ geral: 3 }));
    mocks.action.mockResolvedValue({ ok: false });
    const { result } = renderHook(() => useChatUnread());
    await act(async () => {
      refreshChatUnread({ force: true });
    });
    expect(result.current?.total).toBe(3);
  });
});
