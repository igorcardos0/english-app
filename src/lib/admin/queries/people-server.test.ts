import { beforeEach, describe, expect, it, vi } from "vitest";

import { createSupabaseFake, findQueries } from "@/lib/testing/supabase-fake";

import { parsePeopleFilters } from "../people-query";

/**
 * Admin › Pessoas no servidor (O3-FE-04.1): `listPeople` = 1 chamada de `admin_list_users` por página (2–3 só na
 * página além do fim), filtros/ordem/total no banco; `getPersonDetail` acha a linha com 1 chamada (UUID completo).
 */
vi.mock("server-only", () => ({}));

const fake = createSupabaseFake();
const mocks = vi.hoisted(() => ({ createClient: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));

const { getPersonDetail, listPeople } = await import("./people");

const CLASS_ID = "cccccccc-0000-4000-8000-000000000003";

function uuid(n: number): string {
  return `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

function rawUser(n: number, total: number, overrides: Record<string, unknown> = {}) {
  return {
    id: uuid(n),
    email: `aluno${n}@example.test`,
    display_name: `Aluno ${n}`,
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
    total_count: total,
    ...overrides,
  };
}

/** `admin_list_users` sobre `total` pessoas (total_count em cada linha; bigint pode vir como string). */
function serve(total: number, asString = false): void {
  fake.onRpc((name, args) => {
    if (name !== "admin_list_users") return undefined;
    const { p_limit = 50, p_offset = 0 } = args as { p_limit?: number; p_offset?: number };
    const count = Math.max(0, Math.min(p_limit, total - p_offset));
    return {
      data: Array.from({ length: count }, (_, i) =>
        rawUser(p_offset + i + 1, (asString ? String(total) : total) as number),
      ),
    };
  });
}

beforeEach(() => {
  fake.reset();
  mocks.createClient.mockReset().mockImplementation(async () => fake.client);
});

describe("listPeople", () => {
  it("makes one call per page with the default order and reads total_count", async () => {
    serve(60, true);
    fake.onQuery(() => ({ data: [{ user_id: uuid(26), xp: 40 }] }));
    const page = await listPeople(parsePeopleFilters({ pagina: "2" }));
    expect(fake.rpcCalls).toEqual([
      {
        name: "admin_list_users",
        args: { p_limit: 25, p_offset: 25, p_order: "last_sign_in" },
      },
    ]);
    expect(page).toMatchObject({ page: 2, pageCount: 3, total: 60, emptyDatabase: false });
    expect(page?.items).toHaveLength(25);
    expect(page?.items[0]).toMatchObject({ id: uuid(26), weekXp: 40, banned: false, xp_total: 0 });
    // XP da semana só para os ids da página.
    const daily = findQueries(fake, "daily_stats");
    expect(daily).toHaveLength(1);
    const inOp = daily[0]?.ops.find((op) => op.method === "in");
    expect(inOp?.args[1]).toHaveLength(25);
  });

  it("sends search, filters and order to the database (class id or no class, never both)", async () => {
    serve(3);
    await listPeople(
      parsePeopleFilters({
        q: "ana",
        turma: CLASS_ID,
        status: "suspensa",
        papel: "aluno",
        ordem: "nome",
      }),
    );
    await listPeople(parsePeopleFilters({ turma: "sem", status: "banida", ordem: "cadastro" }));
    expect(fake.rpcCalls.map((call) => call.args)).toEqual([
      {
        p_search: "ana",
        p_limit: 25,
        p_offset: 0,
        p_role: "student",
        p_status: "suspended",
        p_class_id: CLASS_ID,
        p_order: "display_name",
      },
      {
        p_limit: 25,
        p_offset: 0,
        p_status: "banned",
        p_no_class: true,
        p_order: "created_at",
      },
    ]);
  });

  it("past the end: finds the total with 1 call and loads the last page (3 calls, no loop)", async () => {
    serve(30);
    const page = await listPeople(parsePeopleFilters({ pagina: "9" }));
    expect(fake.rpcCalls.map((call) => call.args)).toEqual([
      { p_limit: 25, p_offset: 200, p_order: "last_sign_in" },
      { p_limit: 1, p_offset: 0, p_order: "last_sign_in" },
      { p_limit: 25, p_offset: 25, p_order: "last_sign_in" },
    ]);
    expect(page).toMatchObject({ page: 2, pageCount: 2, total: 30 });
    expect(page?.items).toHaveLength(5);
  });

  it("past the end with nobody left: 2 calls and an empty first page", async () => {
    serve(0);
    const page = await listPeople(parsePeopleFilters({ q: "zé", pagina: "3" }));
    expect(fake.rpcCalls).toHaveLength(2);
    expect(page).toMatchObject({ page: 1, pageCount: 1, total: 0, items: [] });
    expect(page?.emptyDatabase).toBe(false);
  });

  it("emptyDatabase only without search and filters (the order does not count)", async () => {
    serve(0);
    expect((await listPeople(parsePeopleFilters({ ordem: "nome" })))?.emptyDatabase).toBe(true);
    expect((await listPeople(parsePeopleFilters({ q: "ana" })))?.emptyDatabase).toBe(false);
    expect((await listPeople(parsePeopleFilters({ papel: "admin" })))?.emptyDatabase).toBe(false);
  });

  it("returns null when the RPC fails", async () => {
    fake.onRpc(() => ({ error: { code: "P0001", message: "INVALID_ARGUMENT" } }));
    expect(await listPeople(parsePeopleFilters({}))).toBeNull();
  });
});

describe("getPersonDetail → findPersonRow", () => {
  it("finds the row with a single admin_list_users call by full UUID (no profiles read, no scan)", async () => {
    const id = uuid(7);
    fake.onRpc((name) =>
      name === "admin_list_users" ? { data: [rawUser(7, 1, { xp_total: 120 })] } : undefined,
    );
    const detail = await getPersonDetail(id);
    expect(fake.rpcCalls).toEqual([
      { name: "admin_list_users", args: { p_search: id, p_limit: 1 } },
    ]);
    expect(findQueries(fake, "profiles")).toHaveLength(0);
    expect(detail).not.toBeNull();
    expect(detail).not.toBe("error");
    if (detail && detail !== "error") expect(detail.person.id).toBe(id);
  });

  it("returns null for 0 rows or a different id, and 'error' when the RPC fails", async () => {
    fake.onRpc(() => ({ data: [] }));
    expect(await getPersonDetail(uuid(1))).toBeNull();
    fake.onRpc(() => ({ data: [rawUser(2, 1)] }));
    expect(await getPersonDetail(uuid(1))).toBeNull();
    fake.onRpc(() => ({ error: { code: "P0001", message: "FORBIDDEN" } }));
    expect(await getPersonDetail(uuid(1))).toBe("error");
  });
});
