import { beforeEach, describe, expect, it, vi } from "vitest";

import { createSupabaseFake, findQueries, opValue, opsOf } from "@/lib/testing/supabase-fake";

import type { PeopleFilters } from "../people-query";

/**
 * Admin › Pessoas (O3-FE-04: filtros, ordem, paginação e total no banco por `admin_list_users`). Complementa
 * `people-server.test.ts` (frontend): normalização das linhas, XP da semana de Brasília, `total_count` ilegível,
 * falhas na sondagem da página além do fim e o detalhe da pessoa (nível, trilha, histórico).
 */
vi.mock("server-only", () => ({}));

const fake = createSupabaseFake();
const mocks = vi.hoisted(() => ({ createClient: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));

const { getPersonDetail, levelForXp, listClassOptions, listPeople } = await import("./people");

const STAGE = "eeeeeeee-0000-4000-8000-000000000005";
const LEVEL = "ffffffff-0000-4000-8000-000000000006";
const CLASS_ID = "cccccccc-0000-4000-8000-000000000003";

function uuid(n: number): string {
  return `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

function rawUser(n: number, overrides: Record<string, unknown> = {}) {
  return {
    id: uuid(n),
    email: `aluno${n}@example.test`,
    display_name: `Aluno ${String(n).padStart(4, "0")}`,
    avatar_key: "avatar-01",
    role: "student",
    class_id: null,
    class_name: null,
    created_at: "2026-10-01T00:00:00Z",
    last_sign_in_at: null,
    suspended_until: null,
    banned: null,
    xp_total: null,
    current_streak: null,
    last_active_date: null,
    total_count: 1,
    ...overrides,
  };
}

const FILTERS: PeopleFilters = {
  q: "",
  classFilter: { kind: "all" },
  status: null,
  role: null,
  page: 1,
};

beforeEach(() => {
  fake.reset();
  mocks.createClient.mockReset().mockImplementation(async () => fake.client);
  vi.useFakeTimers();
  // Quarta-feira 04/11/2026 01:00 em Brasília (04:00 UTC): a semana vai de segunda 02/11 a domingo 08/11.
  vi.setSystemTime(new Date("2026-11-04T04:00:00Z"));
  return () => vi.useRealTimers();
});

describe("levelForXp (gamificacao.md §12.6)", () => {
  it.each([
    [0, 1],
    [99, 1],
    [100, 2],
    [299, 2],
    [300, 3],
    [600, 4],
    [1000, 5],
    [4500, 10],
    [-50, 1],
  ])("%i XP → level %i", (xp, level) => {
    expect(levelForXp(xp)).toBe(level);
  });
});

describe("listPeople", () => {
  it("normalizes the rows and sums the week XP (Brasília) only for the people on the page", async () => {
    fake.onRpc(() => ({
      data: [
        rawUser(1, {
          role: "admin",
          banned: true,
          email: null,
          xp_total: 50,
          current_streak: 3,
          class_id: CLASS_ID,
          class_name: "Turma Raio",
          total_count: 2,
        }),
        rawUser(2, { role: "owner", total_count: 2 }),
      ],
    }));
    fake.onQuery(() => ({
      data: [
        { user_id: uuid(1), xp: 30 },
        { user_id: uuid(1), xp: 12 },
      ],
    }));
    const page = await listPeople({ ...FILTERS, q: "Aluno" });
    if (!page) throw new Error("expected a page");
    expect(page).toMatchObject({ page: 1, pageCount: 1, total: 2, emptyDatabase: false });
    expect(page.items[0]).toEqual({
      id: uuid(1),
      email: null,
      display_name: "Aluno 0001",
      avatar_key: "avatar-01",
      role: "admin",
      class_id: CLASS_ID,
      class_name: "Turma Raio",
      created_at: "2026-10-01T00:00:00Z",
      last_sign_in_at: null,
      suspended_until: null,
      banned: true,
      xp_total: 50,
      current_streak: 3,
      last_active_date: null,
      weekXp: 42,
    });
    // Papel desconhecido nunca vira admin; nulos viram os padrões.
    expect(page.items[1]).toMatchObject({
      role: "student",
      banned: false,
      xp_total: 0,
      current_streak: 0,
      weekXp: 0,
    });
    const [daily] = findQueries(fake, "daily_stats");
    expect(opsOf(daily)).toEqual(
      expect.arrayContaining(["gte(day,2026-11-02)", "lte(day,2026-11-08)"]),
    );
    expect(opValue(daily!, "in", "user_id")).toEqual([uuid(1), uuid(2)]);
  });

  it("falls back to the known minimum total when total_count is unreadable (no NaN in the pagination)", async () => {
    fake.onRpc(() => ({
      data: Array.from({ length: 25 }, (_, i) => rawUser(26 + i, { total_count: "n/a" })),
    }));
    fake.onQuery(() => ({ data: [] }));
    const page = await listPeople({ ...FILTERS, page: 2 });
    // offset 25 + 25 linhas = 50 conhecidas → 2 páginas.
    expect(page).toMatchObject({ page: 2, pageCount: 2, total: 50 });
  });

  it("distinguishes an empty database from an empty search and skips the XP read", async () => {
    fake.onRpc(() => ({ data: [] }));
    await expect(listPeople(FILTERS)).resolves.toMatchObject({
      emptyDatabase: true,
      total: 0,
      pageCount: 1,
      items: [],
    });
    await expect(listPeople({ ...FILTERS, q: "zzz" })).resolves.toMatchObject({
      emptyDatabase: false,
    });
    expect(findQueries(fake, "daily_stats")).toHaveLength(0);
  });

  it("returns null when the probe or the last page fails past the end (e.g. FORBIDDEN after losing aal2)", async () => {
    // 1ª chamada: página 4 vazia; 2ª (sondagem, p_limit 1) falha.
    fake.onRpc((_name, args) => {
      const { p_limit } = args as { p_limit: number };
      return p_limit === 1 ? { error: { code: "P0001", message: "FORBIDDEN" } } : { data: [] };
    });
    await expect(listPeople({ ...FILTERS, page: 4 })).resolves.toBeNull();
    expect(fake.rpcCalls).toHaveLength(2);

    // Sondagem acha 30 pessoas; a recarga da última página falha.
    fake.reset();
    let calls = 0;
    fake.onRpc((_name, args) => {
      calls += 1;
      const { p_limit } = args as { p_limit: number };
      if (calls === 1) return { data: [] };
      if (p_limit === 1) return { data: [rawUser(1, { total_count: 30 })] };
      return { error: { code: "P0001", message: "FORBIDDEN" } };
    });
    await expect(listPeople({ ...FILTERS, page: 4 })).resolves.toBeNull();
    expect(fake.rpcCalls).toHaveLength(3);
  });
});

describe("getPersonDetail", () => {
  const ANA = uuid(7);

  function serveDetail(options: { progress?: unknown; stage?: unknown; level?: unknown } = {}) {
    fake.onQuery((query) => {
      switch (query.table) {
        case "user_stats":
          return { data: { xp_total: 350, words_learned: 40 } };
        case "stage_progress":
          return {
            data:
              options.progress === undefined
                ? { stage_id: STAGE, updated_at: "x" }
                : options.progress,
          };
        case "stages":
          return {
            data: options.stage === undefined ? { position: 4, level_id: LEVEL } : options.stage,
          };
        case "levels":
          return { data: options.level === undefined ? { position: 2 } : options.level };
        case "audit_log":
          return {
            data: [
              {
                id: 3,
                action: "user.suspend",
                details: { reason: "spam" },
                created_at: "2026-11-01T10:00:00Z",
                actor_id: uuid(1),
              },
              {
                id: 2,
                action: "user.set_role",
                details: ["not", "an", "object"],
                created_at: "2026-10-01T10:00:00Z",
                actor_id: null,
              },
            ],
          };
        case "daily_stats":
          return { data: [{ user_id: ANA, xp: 80 }] };
        default:
          return undefined;
      }
    });
  }

  it("builds level, stats, trail and history from the stats, progress and audit of that id", async () => {
    fake.onRpc(() => ({ data: [rawUser(7, { current_streak: 5, xp_total: 10 })] }));
    serveDetail();
    const detail = await getPersonDetail(ANA);
    if (!detail || detail === "error") throw new Error("expected a detail");
    expect(fake.rpcCalls).toEqual([
      { name: "admin_list_users", args: { p_search: ANA, p_limit: 1 } },
    ]);
    // XP de user_stats (350) vence o da linha (10): nível 3.
    expect(detail.level).toBe(3);
    expect(detail.stats).toEqual({ xpTotal: 350, wordsLearned: 40, streak: 5, weekXp: 80 });
    expect(detail.trail).toEqual({ level: 2, stage: 4 });
    expect(detail.history).toEqual([
      {
        id: 3,
        action: "user.suspend",
        details: { reason: "spam" },
        createdAt: "2026-11-01T10:00:00Z",
        actorId: uuid(1),
      },
      {
        id: 2,
        action: "user.set_role",
        details: {},
        createdAt: "2026-10-01T10:00:00Z",
        actorId: null,
      },
    ]);
    // Todas as leituras filtram pela pessoa pedida (sem IDOR entre linhas).
    for (const table of ["user_stats", "stage_progress"]) {
      expect(opValue(findQueries(fake, table)[0]!, "eq", "user_id")).toBe(ANA);
    }
    const [audit] = findQueries(fake, "audit_log");
    expect(opsOf(audit)).toEqual(
      expect.arrayContaining(["eq(target_type,user)", `eq(target_id,${ANA})`, "limit(5)"]),
    );
  });

  it("accepts the id in any letter case (UUID compared case-insensitively)", async () => {
    fake.onRpc(() => ({ data: [rawUser(7)] }));
    serveDetail({ progress: null });
    const detail = await getPersonDetail(ANA.toUpperCase());
    if (!detail || detail === "error") throw new Error("expected a detail");
    expect(detail.person.id).toBe(ANA);
    expect(detail.trail).toBeNull();
  });

  it("returns null for an unknown id and 'error' when the lookup fails, without reading the details", async () => {
    fake.onRpc(() => ({ data: [] }));
    await expect(getPersonDetail(ANA)).resolves.toBeNull();
    fake.onRpc(() => ({ error: { code: "P0001", message: "FORBIDDEN" } }));
    await expect(getPersonDetail(ANA)).resolves.toBe("error");
    expect(findQueries(fake, "user_stats")).toHaveLength(0);
    expect(findQueries(fake, "audit_log")).toHaveLength(0);
  });

  it("leaves the trail empty when the stage or level no longer exists, and uses the row XP without stats", async () => {
    fake.onRpc(() => ({ data: [rawUser(7, { xp_total: 120 })] }));
    fake.onQuery((query) => {
      if (query.table === "stage_progress") return { data: { stage_id: STAGE } };
      if (query.table === "stages") return { data: { position: 1, level_id: LEVEL } };
      return { data: null };
    });
    const detail = await getPersonDetail(ANA);
    if (!detail || detail === "error") throw new Error("expected a detail");
    expect(detail.trail).toBeNull();
    expect(detail.stats).toMatchObject({ xpTotal: 120, wordsLearned: 0, weekXp: 0 });
    expect(detail.level).toBe(2);
    expect(detail.history).toEqual([]);

    fake.onQuery((query) =>
      query.table === "stage_progress" ? { data: { stage_id: STAGE } } : { data: null },
    );
    const noStage = await getPersonDetail(ANA);
    if (!noStage || noStage === "error") throw new Error("expected a detail");
    expect(noStage.trail).toBeNull();
    expect(findQueries(fake, "levels")).toHaveLength(1); // só a 1ª chamada chegou a ler o nível
  });
});

describe("listClassOptions", () => {
  it("lists classes by name, never reading invite_code", async () => {
    fake.onQuery(() => ({ data: [{ id: CLASS_ID, name: "Turma Raio" }] }));
    await expect(listClassOptions()).resolves.toEqual([{ id: CLASS_ID, name: "Turma Raio" }]);
    expect(opsOf(fake.queries[0])).toEqual(["select(id, name)", "order(name)"]);
    fake.onQuery(() => ({ data: null }));
    await expect(listClassOptions()).resolves.toEqual([]);
  });
});
