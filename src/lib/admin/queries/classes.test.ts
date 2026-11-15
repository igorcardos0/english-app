import { beforeEach, describe, expect, it, vi } from "vitest";

import { createSupabaseFake, findQueries, opValue, opsOf } from "@/lib/testing/supabase-fake";

vi.mock("server-only", () => ({}));

const fake = createSupabaseFake();
const mocks = vi.hoisted(() => ({ createClient: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));

const { getClassDetail, listAdminClasses } = await import("./classes");
const { getAdminCounters, getAdminPendingCounts } = await import("./overview");
const { loadProfileNames, loadXpByUser } = await import("./shared");

const C1 = "cccccccc-0000-4000-8000-000000000001";
const C2 = "cccccccc-0000-4000-8000-000000000002";
const C3 = "cccccccc-0000-4000-8000-000000000003";
const ANA = "aaaaaaaa-0000-4000-8000-000000000001";
const BIA = "aaaaaaaa-0000-4000-8000-000000000002";
const CAIO = "aaaaaaaa-0000-4000-8000-000000000003";
const S1 = "eeeeeeee-0000-4000-8000-000000000001";
const S2 = "eeeeeeee-0000-4000-8000-000000000002";

function klass(id: string, name: string) {
  return {
    id,
    name,
    emblem_symbol: "star",
    emblem_color: "red",
    invite_code: "RAIO-7K2",
    members: 3,
  };
}

beforeEach(() => {
  fake.reset();
  mocks.createClient.mockReset().mockImplementation(async () => fake.client);
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-11-01T15:00:00Z")); // domingo em Brasília
  return () => vi.useRealTimers();
});

describe("listAdminClasses", () => {
  it("joins week XP from get_ranking and sorts by XP desc, then name (pt-BR)", async () => {
    fake.onRpc((name) =>
      name === "admin_list_classes"
        ? { data: [klass(C1, "Onda"), klass(C2, "Árvore"), klass(C3, "Raio")] }
        : {
            data: [
              { entity_id: C3, xp: "120" },
              { entity_id: C1, xp: 40 },
              { entity_id: C2, xp: "abc" },
            ],
          },
    );
    const rows = await listAdminClasses();
    expect(rows?.map((r) => [r.name, r.weekXp])).toEqual([
      ["Raio", 120],
      ["Onda", 40],
      ["Árvore", 0],
    ]);
    expect(rows?.[0]).toEqual({
      id: C3,
      name: "Raio",
      emblemSymbol: "star",
      emblemColor: "red",
      inviteCode: "RAIO-7K2",
      members: 3,
      weekXp: 120,
    });
    expect(fake.rpcCalls[1]).toEqual({
      name: "get_ranking",
      args: {
        p_scope: "classes",
        p_period: "week",
        p_mode: "sum",
        p_limit: 100,
        p_my_class_only: false,
      },
    });
  });

  it("ties on XP are ordered by name with accents", async () => {
    fake.onRpc((name) =>
      name === "admin_list_classes"
        ? { data: [klass(C1, "Onda"), klass(C2, "Árvore")] }
        : { error: { code: "X" } },
    );
    expect((await listAdminClasses())?.map((r) => r.name)).toEqual(["Árvore", "Onda"]);
  });

  it("returns null when the classes cannot be read", async () => {
    fake.onRpc(() => ({ error: { code: "P0001", message: "FORBIDDEN" } }));
    await expect(listAdminClasses()).resolves.toBeNull();
  });
});

describe("getClassDetail", () => {
  function serve(options: { members?: string[]; error?: boolean; adminInC1?: boolean } = {}) {
    const members = options.members ?? [ANA, BIA, CAIO];
    fake.onRpc((name, args) => {
      if (name === "admin_list_classes") return { data: [klass(C1, "Onda"), klass(C2, "Raio")] };
      const period = (args as { p_period: string }).p_period;
      return {
        data:
          period === "week"
            ? [
                { entity_id: C2, rank: 1, xp: 99, is_me: false },
                { entity_id: C1, rank: 2, xp: 10, is_me: options.adminInC1 === true },
              ]
            : [{ entity_id: C2, rank: 1, xp: 99, is_me: false }],
      };
    });
    fake.onQuery((query) => {
      switch (query.table) {
        case "class_members":
          return options.error
            ? { error: { code: "XX000", message: "x" } }
            : { data: members.map((user_id) => ({ user_id })) };
        case "profiles":
          return {
            data: [
              { id: ANA, display_name: "Ana", avatar_key: "avatar-01" },
              { id: BIA, display_name: "Bia", avatar_key: "avatar-02" },
              { id: CAIO, display_name: "Caio", avatar_key: "avatar-03" },
            ],
          };
        case "daily_stats":
          return {
            data: [
              { user_id: BIA, xp: 50 },
              { user_id: CAIO, xp: 50 },
              { user_id: BIA, xp: 5 },
            ],
          };
        case "stage_progress":
          return {
            data: [
              { user_id: ANA, stage_id: S2, updated_at: "2026-11-01T10:00:00Z" },
              { user_id: ANA, stage_id: S1, updated_at: "2026-10-01T10:00:00Z" },
              { user_id: BIA, stage_id: S1, updated_at: "2026-10-20T10:00:00Z" },
            ],
          };
        case "stages":
          return {
            data: [
              { id: S1, position: 3, levels: { position: 1 } },
              { id: S2, position: 1, levels: [{ position: 2 }] },
            ],
          };
        default:
          return undefined;
      }
    });
  }

  it("lists members by week XP, with their latest stage, and the class ranks", async () => {
    serve();
    const detail = await getClassDetail(C1);
    if (!detail || detail === "error") throw new Error("expected a detail");
    expect(detail.klass.name).toBe("Onda");
    expect(detail.members).toEqual([
      {
        id: BIA,
        displayName: "Bia",
        avatarKey: "avatar-02",
        weekXp: 55,
        stage: { level: 1, stage: 3 },
      },
      { id: CAIO, displayName: "Caio", avatarKey: "avatar-03", weekXp: 50, stage: null },
      {
        id: ANA,
        displayName: "Ana",
        avatarKey: "avatar-01",
        weekXp: 0,
        stage: { level: 2, stage: 1 },
      },
    ]);
    expect(detail.weekRank).toBe(2);
    // Sem XP na temporada a turma não aparece no ranking.
    expect(detail.seasonRank).toBeNull();
    const [members] = findQueries(fake, "class_members");
    expect(opsOf(members)).toEqual(["select(user_id)", `eq(class_id,${C1})`]);
    const [daily] = findQueries(fake, "daily_stats");
    expect(opsOf(daily)).toEqual(
      expect.arrayContaining(["gte(day,2026-10-26)", "lte(day,2026-11-01)"]),
    );
  });

  // QA-UNIT-02: em `get_ranking`, `is_me` marca a PRÓPRIA linha ranqueada da turma do chamador
  // (functions_game.sql: `(r.id = v_class) as me`), não uma linha extra. `rankOf` descarta `is_me` e o admin que é
  // membro da turma vê "—" no lugar da posição dela.
  it("shows the class rank even when the admin belongs to that class (QA-UNIT-02)", async () => {
    serve({ adminInC1: true });
    const detail = await getClassDetail(C1);
    if (!detail || detail === "error") throw new Error("expected a detail");
    expect(detail.weekRank).toBe(2);
  });

  it("handles an empty class without member lookups", async () => {
    serve({ members: [] });
    const detail = await getClassDetail(C1);
    expect(detail).toMatchObject({ members: [] });
    expect(findQueries(fake, "profiles")).toHaveLength(0);
    expect(findQueries(fake, "stage_progress")).toHaveLength(0);
    expect(findQueries(fake, "stages")).toHaveLength(0);
  });

  it("returns null for an unknown class and 'error' on read failures", async () => {
    serve();
    await expect(getClassDetail("dddddddd-0000-4000-8000-000000000000")).resolves.toBeNull();
    serve({ error: true });
    await expect(getClassDetail(C1)).resolves.toBe("error");
    fake.onRpc(() => ({ error: { code: "P0001", message: "FORBIDDEN" } }));
    await expect(getClassDetail(C1)).resolves.toBe("error");
  });
});

describe("overview counters", () => {
  it("counts students, classes and open reports, with season end and last audit", async () => {
    fake.onQuery((query) => {
      switch (query.table) {
        case "profiles":
          return { count: 120 };
        case "classes":
          return { count: 6 };
        case "content_reports":
          return { count: 2 };
        case "reports":
          return { count: null };
        case "settings":
          return { data: { season_end: "2026-12-31" } };
        case "audit_log":
          return { data: { created_at: "2026-11-01T10:00:00Z" } };
        default:
          return undefined;
      }
    });
    await expect(getAdminCounters()).resolves.toEqual({
      students: 120,
      classes: 6,
      openContentReports: 2,
      openReports: 0,
      seasonEnd: "2026-12-31",
      lastAuditAt: "2026-11-01T10:00:00Z",
    });
    expect(opsOf(findQueries(fake, "profiles")[0])).toContain("eq(role,student)");
    expect(opsOf(findQueries(fake, "reports")[0])).toContain("eq(status,open)");
  });

  it("each counter fails alone (null = '—')", async () => {
    fake.onQuery((query) =>
      query.table === "classes" || query.table === "audit_log"
        ? { error: { code: "XX000", message: "x" } }
        : { count: 1, data: null },
    );
    await expect(getAdminCounters()).resolves.toEqual({
      students: 1,
      classes: null,
      openContentReports: 1,
      openReports: 1,
      seasonEnd: null,
      lastAuditAt: null,
    });
    fake.onQuery(() => ({ error: { code: "XX000", message: "x" } }));
    await expect(getAdminCounters()).resolves.toEqual({
      students: null,
      classes: null,
      openContentReports: null,
      openReports: null,
      seasonEnd: null,
      lastAuditAt: null,
    });
  });

  it("pending badges count open items; an error becomes 0", async () => {
    fake.onQuery((query) => (query.table === "reports" ? { count: 4 } : { error: { code: "X" } }));
    await expect(getAdminPendingCounts()).resolves.toEqual({ conteudo: 0, moderacao: 4 });
    fake.onQuery(() => ({ count: null }));
    await expect(getAdminPendingCounts()).resolves.toEqual({ conteudo: 0, moderacao: 0 });
  });
});

describe("shared loaders", () => {
  it("loadProfileNames dedupes, ignores nulls and reads in chunks of 100", async () => {
    const ids = Array.from(
      { length: 150 },
      (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
    );
    fake.onQuery((query) => ({
      data: (opValue(query, "in", "id") as string[]).map((id) => ({
        id,
        display_name: `P${id.slice(-3)}`,
        avatar_key: "avatar-01",
        role: "student",
      })),
    }));
    const map = await loadProfileNames(fake.client as never, [...ids, ids[0], null, undefined]);
    expect(map.size).toBe(150);
    expect(fake.queries.map((query) => (opValue(query, "in", "id") as string[]).length)).toEqual([
      100, 50,
    ]);
    expect(map.get(ids[149]!)).toEqual({
      id: ids[149],
      displayName: "P149",
      avatarKey: "avatar-01",
      role: "student",
    });
  });

  it("loadXpByUser sums per user within the day range, in chunks, and skips empty input", async () => {
    await expect(
      loadXpByUser(fake.client as never, [], "2026-10-26", "2026-11-01"),
    ).resolves.toEqual(new Map());
    expect(fake.queries).toHaveLength(0);
    fake.onQuery(() => ({
      data: [
        { user_id: ANA, xp: 10 },
        { user_id: ANA, xp: 7 },
        { user_id: BIA, xp: 1 },
      ],
    }));
    const map = await loadXpByUser(fake.client as never, [ANA, BIA], "2026-10-26", "2026-11-01");
    expect(map).toEqual(
      new Map([
        [ANA, 17],
        [BIA, 1],
      ]),
    );
    expect(opsOf(fake.queries[0])).toEqual([
      "select(user_id, xp)",
      `in(user_id,${JSON.stringify([ANA, BIA])})`,
      "gte(day,2026-10-26)",
      "lte(day,2026-11-01)",
    ]);
  });
});
