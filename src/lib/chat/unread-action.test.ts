import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const ME = "11111111-1111-4111-8111-111111111111";
const BLOCKED = "22222222-2222-4222-8222-222222222222";
const GENERAL = "33333333-3333-4333-8333-333333333333";
const DM = "44444444-4444-4444-8444-444444444444";
const QUIET = "55555555-5555-4555-8555-555555555555";

const mocks = vi.hoisted(() => ({
  user: null as null | { id: string },
  rooms: [] as unknown[],
  counts: new Map<string, number>(),
  queries: [] as { room: string; or: string; since: string | null }[],
}));

vi.mock("@/lib/auth/dal", () => ({
  getSessionUser: async () => mocks.user,
  requireUser: async () => mocks.user,
}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    rpc: async () => ({ data: mocks.rooms, error: null }),
    from: (table: string) => {
      if (table === "blocks") {
        return {
          select: () => ({
            eq: () => ({ limit: async () => ({ data: [{ blocked_id: BLOCKED }], error: null }) }),
          }),
        };
      }
      // messages: select(head) → eq(room) → is(deleted_at) → or(...) → [gt(created_at)] → await
      const state = { room: "", or: "", since: null as string | null };
      const query = {
        select: () => query,
        eq: (_col: string, room: string) => {
          state.room = room;
          return query;
        },
        is: () => query,
        or: (filter: string) => {
          state.or = filter;
          return query;
        },
        gt: (_col: string, since: string) => {
          state.since = since;
          return query;
        },
        then: (resolve: (value: { count: number }) => void) => {
          mocks.queries.push({ ...state });
          resolve({ count: mocks.counts.get(state.room) ?? 0 });
        },
      };
      return query;
    },
  }),
}));

const { getChatUnreadAction } = await import("./actions");

const BASELINE = "2026-11-01T10:00:00.000Z";

beforeEach(() => {
  mocks.user = { id: ME };
  mocks.counts.clear();
  mocks.queries.length = 0;
  mocks.rooms = [
    { room_id: GENERAL, kind: "general", last_message_at: "2026-11-01T12:00:00+00:00" },
    { room_id: DM, kind: "direct", last_message_at: "2026-11-01T11:00:00+00:00" },
    { room_id: QUIET, kind: "class", last_message_at: "2026-11-01T09:00:00+00:00" },
  ];
});

describe("getChatUnreadAction (badge de não lidas no servidor)", () => {
  it("sem sessão ou com entrada inválida → ok: false, sem consulta", async () => {
    mocks.user = null;
    expect(await getChatUnreadAction({ seen: {}, baseline: BASELINE })).toEqual({ ok: false });
    mocks.user = { id: ME };
    for (const bad of [
      null,
      { seen: {}, baseline: "ontem" },
      { seen: { "nao-e-uuid": BASELINE }, baseline: BASELINE },
      { seen: {}, baseline: BASELINE, extra: 1 },
    ]) {
      expect(await getChatUnreadAction(bad)).toEqual({ ok: false });
    }
    expect(mocks.queries).toEqual([]);
  });

  it("conta só salas com mensagem nova, aplica o corte, o teto e esconde bloqueados fora da DM", async () => {
    mocks.counts.set(GENERAL, 42);
    mocks.counts.set(DM, 2);
    const result = await getChatUnreadAction({
      seen: { [DM]: "2026-11-01T10:30:00+00:00" },
      baseline: BASELINE,
    });
    expect(result).toEqual({ ok: true, total: 12, perRoom: { [GENERAL]: 10, [DM]: 2 } });
    // a sala sem mensagem depois da linha de base nem é consultada
    expect(mocks.queries.map((q) => q.room).sort()).toEqual([GENERAL, DM].sort());
    const general = mocks.queries.find((q) => q.room === GENERAL);
    const dm = mocks.queries.find((q) => q.room === DM);
    expect(general?.since).toBe(BASELINE);
    expect(general?.or).toContain(BLOCKED);
    expect(dm?.since).toBe("2026-11-01T10:30:00+00:00");
    expect(dm?.or).not.toContain(BLOCKED);
  });
});
