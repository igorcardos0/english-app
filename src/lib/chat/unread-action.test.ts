import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const ME = "11111111-1111-4111-8111-111111111111";
const GENERAL = "33333333-3333-4333-8333-333333333333";
const DM = "44444444-4444-4444-8444-444444444444";
const QUIET = "55555555-5555-4555-8555-555555555555";

const mocks = vi.hoisted(() => ({
  user: null as null | { id: string },
  rooms: [] as unknown[],
  error: null as null | { code: string; message: string },
  rpc: vi.fn(),
  from: vi.fn(),
}));

vi.mock("@/lib/auth/dal", () => ({
  getSessionUser: async () => mocks.user,
  requireUser: async () => mocks.user,
}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ rpc: mocks.rpc, from: mocks.from }),
}));

const { getChatUnreadAction } = await import("./actions");

beforeEach(() => {
  mocks.user = { id: ME };
  mocks.error = null;
  mocks.rooms = [
    { room_id: GENERAL, kind: "general", unread_count: 100 },
    { room_id: DM, kind: "direct", unread_count: 2 },
    { room_id: QUIET, kind: "class", unread_count: 0 },
    { room_id: "nao-e-uuid", kind: "direct", unread_count: 5 },
  ];
  mocks.rpc.mockReset().mockImplementation(async () => ({
    data: mocks.error ? null : mocks.rooms,
    error: mocks.error,
  }));
  mocks.from.mockReset();
});

describe("getChatUnreadAction (não lidas do servidor: get_my_chat_rooms.unread_count)", () => {
  it("sem sessão → ok: false, sem consulta", async () => {
    mocks.user = null;
    expect(await getChatUnreadAction()).toEqual({ ok: false });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("1 RPC, sem consultas por sala; só salas com não lidas; teto 100", async () => {
    const result = await getChatUnreadAction();
    expect(result).toEqual({ ok: true, perRoom: { [GENERAL]: 100, [DM]: 2 } });
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
    expect(mocks.rpc).toHaveBeenCalledWith("get_my_chat_rooms");
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("contagem fora do formato vira 0 e acima do teto fica em 100", async () => {
    mocks.rooms = [
      { room_id: GENERAL, kind: "general", unread_count: 250 },
      { room_id: DM, kind: "direct", unread_count: "3" },
      { room_id: QUIET, kind: "class", unread_count: -1 },
    ];
    expect(await getChatUnreadAction()).toEqual({ ok: true, perRoom: { [GENERAL]: 100 } });
  });

  it("erro da RPC (inclusive ACCOUNT_BANNED) → ok: false, sem redirect numa consulta de fundo", async () => {
    mocks.error = { code: "P0001", message: "ACCOUNT_BANNED" };
    expect(await getChatUnreadAction()).toEqual({ ok: false });
    mocks.rpc.mockRejectedValueOnce(new Error("fetch failed"));
    expect(await getChatUnreadAction()).toEqual({ ok: false });
  });
});
