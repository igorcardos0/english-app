import { beforeEach, describe, expect, it, vi } from "vitest";

import { createSupabaseFake, opsOf, p0001 } from "@/lib/testing/supabase-fake";

vi.mock("server-only", () => ({}));

const fake = createSupabaseFake();
const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(),
  handleAccountBanned: vi.fn(async () => {
    throw new Error("NEXT_REDIRECT:/conta-bloqueada");
  }),
  createClient: vi.fn(),
}));

vi.mock("@/lib/auth/dal", () => ({ requireUser: mocks.requireUser }));
vi.mock("@/lib/auth/banned", async () => {
  const actual = await vi.importActual<typeof import("@/lib/auth/banned")>("@/lib/auth/banned");
  return {
    isAccountBanned: actual.isAccountBanned,
    handleAccountBanned: mocks.handleAccountBanned,
  };
});
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));

const { RANKING_MAX, RANKING_PAGE, getRanking, getSeason, toRankingEntry } = await import("./data");

const ME = "11111111-1111-4111-8111-111111111111";

beforeEach(() => {
  fake.reset();
  mocks.requireUser.mockReset().mockResolvedValue({ id: ME, email: null, aal: "aal1" });
  mocks.handleAccountBanned.mockClear();
  mocks.createClient.mockReset().mockImplementation(async () => fake.client);
});

describe("toRankingEntry", () => {
  it("maps a row (bigint as text) and never exposes extra columns", () => {
    expect(
      toRankingEntry({
        rank: "3",
        entity_id: ME,
        name: "Ana",
        avatar_key: "avatar-01",
        emblem_symbol: null,
        emblem_color: null,
        xp: "1200",
        members: null,
        is_me: true,
        invite_code: "RAIO-7K2",
      }),
    ).toEqual({
      rank: 3,
      id: ME,
      name: "Ana",
      avatarKey: "avatar-01",
      emblemSymbol: null,
      emblemColor: null,
      xp: 1200,
      members: null,
      isMe: true,
    });
  });

  it("keeps an unranked 'me' row (rank null, no XP) and clamps negative or invalid XP to 0", () => {
    expect(
      toRankingEntry({ rank: null, entity_id: ME, name: "", xp: -5, is_me: "yes" }),
    ).toMatchObject({
      rank: null,
      name: "",
      xp: 0,
      isMe: false,
    });
    expect(
      toRankingEntry({ rank: 0, entity_id: ME, name: "Ana", xp: "1e3", members: 12 }),
    ).toMatchObject({
      rank: null,
      xp: 0,
      members: 12,
    });
  });

  it("drops rows without id or name", () => {
    expect(toRankingEntry({ entity_id: ME })).toBeNull();
    expect(toRankingEntry({ name: "Ana" })).toBeNull();
    expect(toRankingEntry(null)).toBeNull();
    expect(toRankingEntry("row")).toBeNull();
  });
});

describe("getRanking", () => {
  it("calls get_ranking with the filters and maps the rows", async () => {
    fake.onRpc(() => ({
      data: [{ rank: 1, entity_id: ME, name: "Ana", xp: 50 }, { name: "broken" }],
    }));
    await expect(getRanking("people", "week", "sum")).resolves.toEqual({
      ok: true,
      rows: [expect.objectContaining({ id: ME, rank: 1, xp: 50 })],
    });
    expect(fake.rpcCalls).toEqual([
      {
        name: "get_ranking",
        args: {
          p_scope: "people",
          p_period: "week",
          p_mode: "sum",
          p_limit: RANKING_PAGE,
          p_my_class_only: false,
        },
      },
    ]);
  });

  it.each([
    [0, 1],
    [7.8, 7],
    [100, 100],
    [500, RANKING_MAX],
  ])("caps the limit %d at %d (1..100, contract of get_ranking)", async (limit, expected) => {
    fake.onRpc(() => ({ data: [] }));
    await getRanking("classes", "season", "avg", limit, true);
    expect(fake.rpcCalls[0]?.args).toMatchObject({ p_limit: expected, p_my_class_only: true });
  });

  it("returns { ok: false } for errors, failures and unexpected payloads", async () => {
    fake.onRpc(() => ({ error: p0001("INVALID_ARGUMENT") }));
    await expect(getRanking("people", "week", "avg")).resolves.toEqual({ ok: false });
    fake.onRpc(() => {
      throw new Error("offline");
    });
    await expect(getRanking("people", "week", "sum")).resolves.toEqual({ ok: false });
    fake.onRpc(() => ({ data: { rows: [] } }));
    await expect(getRanking("people", "week", "sum")).resolves.toEqual({ ok: false });
  });

  it("requires a session and redirects a banned account", async () => {
    fake.onRpc(() => ({ error: p0001("ACCOUNT_BANNED") }));
    await expect(getRanking("people", "week", "sum")).rejects.toThrow(
      "NEXT_REDIRECT:/conta-bloqueada",
    );
    mocks.requireUser.mockRejectedValue(new Error("NEXT_REDIRECT:/entrar"));
    fake.reset();
    await expect(getRanking("people", "week", "sum")).rejects.toThrow("NEXT_REDIRECT:/entrar");
    expect(fake.rpcCalls).toHaveLength(0);
  });
});

describe("getSeason", () => {
  it("reads the public season columns of settings (id = 1)", async () => {
    fake.onQuery(() => ({
      data: { season_name: "Temporada 1", season_start: "2026-11-01", season_end: "2027-01-31" },
    }));
    await expect(getSeason()).resolves.toEqual({
      name: "Temporada 1",
      start: "2026-11-01",
      end: "2027-01-31",
    });
    expect(opsOf(fake.queries[0])).toEqual([
      "select(season_name, season_start, season_end)",
      "eq(id,1)",
      "maybeSingle()",
    ]);
  });

  it("returns null without a row, on error or failure", async () => {
    fake.onQuery(() => ({ data: null }));
    await expect(getSeason()).resolves.toBeNull();
    fake.onQuery(() => ({ error: { code: "XX000", message: "x" } }));
    await expect(getSeason()).resolves.toBeNull();
    mocks.createClient.mockRejectedValue(new Error("boom"));
    await expect(getSeason()).resolves.toBeNull();
  });
});
