import { beforeEach, describe, expect, it, vi } from "vitest";

import { createSupabaseFake, findQueries, opValue, opsOf } from "@/lib/testing/supabase-fake";

import type { AuditFilters } from "../audit-query";

vi.mock("server-only", () => ({}));

const fake = createSupabaseFake();
const mocks = vi.hoisted(() => ({ createClient: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));

const { listAdminOptions, listAudit } = await import("./audit");

const ADMIN = "aaaaaaaa-0000-4000-8000-000000000001";
const USER = "bbbbbbbb-0000-4000-8000-000000000002";
const CLASS_ID = "cccccccc-0000-4000-8000-000000000003";
const WORD = "dddddddd-0000-4000-8000-000000000004";
const STAGE = "eeeeeeee-0000-4000-8000-000000000005";
const LEVEL = "ffffffff-0000-4000-8000-000000000006";
const SENTENCE = "12121212-0000-4000-8000-000000000007";
const REPORT = "13131313-0000-4000-8000-000000000008";
const CONTENT_REPORT = "14141414-0000-4000-8000-000000000009";

const NO_FILTERS: AuditFilters = {
  period: "tudo",
  from: null,
  to: null,
  action: null,
  actorId: null,
  target: null,
  targetId: null,
  cursor: null,
};

function entry(
  id: number,
  target_type: string,
  target_id: string | null,
  extra: Record<string, unknown> = {},
) {
  return {
    id,
    created_at: `2026-11-01T12:${String(id % 60).padStart(2, "0")}:00Z`,
    action: "user.ban",
    target_type,
    target_id,
    details: { reason: "spam" },
    actor_id: ADMIN,
    ...extra,
  };
}

function pageQuery() {
  return findQueries(fake, "audit_log").find((query) => opValue(query, "limit") !== undefined);
}
function countQuery() {
  return findQueries(fake, "audit_log").find((query) => opValue(query, "limit") === undefined);
}

beforeEach(() => {
  fake.reset();
  mocks.createClient.mockReset().mockImplementation(async () => fake.client);
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-11-01T15:00:00Z"));
  return () => vi.useRealTimers();
});

describe("listAudit", () => {
  it("reads 26 rows (25 + 1 probe), newest first with id as tie-breaker, and resolves actor and targets", async () => {
    const rows = [
      entry(9, "user", USER),
      entry(8, "class", CLASS_ID, { details: ["not", "an", "object"] }),
      entry(7, "words", WORD),
      entry(6, "stages", STAGE),
      entry(5, "levels", LEVEL),
      entry(4, "sentences", SENTENCE),
      entry(3, "report", REPORT),
      entry(2, "content_report", CONTENT_REPORT),
      entry(1, "settings", "1", { actor_id: null }),
      entry(0, "user", "not-a-uuid"),
    ];
    fake.onQuery((query) => {
      switch (query.table) {
        case "audit_log":
          return opValue(query, "limit") ? { data: rows } : { count: 10 };
        case "profiles":
          return {
            data: [
              { id: ADMIN, display_name: "Admin Zé", avatar_key: "avatar-01", role: "admin" },
              { id: USER, display_name: "Ana", avatar_key: "avatar-02", role: "student" },
            ],
          };
        case "classes":
          return { data: [{ id: CLASS_ID, name: "Turma Raio" }] };
        case "words":
          return { data: [{ id: WORD, en: "bread" }] };
        case "stages":
          return { data: [{ id: STAGE, title: "Casa", level_id: LEVEL }] };
        case "levels":
          return { data: [{ id: LEVEL, title: "Nível 1" }] };
        case "sentences":
          return { data: [{ id: SENTENCE, en: "x".repeat(60), stage_id: STAGE }] };
        case "reports":
          return { data: [{ id: REPORT }] };
        case "content_reports":
          return { data: [{ id: CONTENT_REPORT }] };
        default:
          return undefined;
      }
    });
    const page = await listAudit(NO_FILTERS);
    if (!page) throw new Error("expected a page");
    expect(page.total).toBe(10);
    expect(page.next).toBeNull();
    expect(page.entries.map((e) => [e.targetType, e.targetName, e.targetHref])).toEqual([
      ["user", "Ana", `/admin/pessoas/${USER}`],
      ["class", "Turma Raio", `/admin/turmas/${CLASS_ID}`],
      ["words", "bread", `/admin/conteudo/palavra/${WORD}`],
      ["stages", "Casa", `/admin/conteudo?nivel=${LEVEL}&etapa=${STAGE}`],
      ["levels", "Nível 1", `/admin/conteudo?nivel=${LEVEL}`],
      ["sentences", "x".repeat(40), null],
      ["report", "Denúncia", `/admin/moderacao/${REPORT}`],
      ["content_report", "Erro reportado", "/admin/conteudo/erros"],
      ["settings", "Configurações do app", "/admin/configuracoes"],
      ["user", null, null],
    ]);
    expect(page.entries[0]).toMatchObject({
      id: 9,
      action: "user.ban",
      details: { reason: "spam" },
      actorId: ADMIN,
      actor: { id: ADMIN, displayName: "Admin Zé", avatarKey: "avatar-01", role: "admin" },
    });
    expect(page.entries[1]?.details).toEqual({});
    expect(page.entries[8]).toMatchObject({ actorId: null, actor: null });
    expect(opsOf(pageQuery())).toEqual([
      "select(id, created_at, action, target_type, target_id, details, actor_id)",
      'order(created_at,{"ascending":false})',
      'order(id,{"ascending":false})',
      "limit(26)",
    ]);
    expect(opsOf(countQuery())).toEqual(['select(id,{"count":"exact","head":true})']);
    // Id fora do formato não vai para a consulta de perfis.
    const profiles = findQueries(fake, "profiles").flatMap(
      (query) => opValue(query, "in", "id") as string[],
    );
    expect(profiles).not.toContain("not-a-uuid");
  });

  it("returns a cursor when there is a 26th row and keeps only 25 entries", async () => {
    const rows = Array.from({ length: 26 }, (_, i) => entry(100 - i, "settings", null));
    fake.onQuery((query) =>
      query.table === "audit_log"
        ? opValue(query, "limit")
          ? { data: rows }
          : { count: null }
        : { data: [] },
    );
    const page = await listAudit(NO_FILTERS);
    expect(page?.entries).toHaveLength(25);
    expect(page?.next).toEqual({ createdAt: rows[24]!.created_at, id: 76 });
    // count nulo → total = linhas visíveis.
    expect(page?.total).toBe(25);
  });

  it("applies every filter to the page and to the count, and the cursor only to the page", async () => {
    fake.onQuery((query) => (query.table === "audit_log" ? { data: [], count: 0 } : undefined));
    await listAudit({
      period: "personalizado",
      from: "2026-10-01",
      to: "2026-10-31",
      action: "user.ban",
      actorId: ADMIN,
      target: "report",
      targetId: USER,
      cursor: { createdAt: "2026-10-31T12:00:00.000Z", id: 42 },
    });
    const common = [
      "gte(created_at,2026-10-01T00:00:00-03:00)",
      "lt(created_at,2026-11-01T00:00:00-03:00)",
      "eq(action,user.ban)",
      `eq(actor_id,${ADMIN})`,
      'in(target_type,["report","content_report"])',
      `eq(target_id,${USER})`,
    ];
    expect(opsOf(pageQuery())).toEqual(expect.arrayContaining(common));
    expect(opsOf(pageQuery())).toContain(
      'or(created_at.lt."2026-10-31T12:00:00.000Z",and(created_at.eq."2026-10-31T12:00:00.000Z",id.lt.42))',
    );
    expect(opsOf(countQuery())).toEqual(expect.arrayContaining(common));
    expect(countQuery()?.ops.some((op) => op.method === "or")).toBe(false);
  });

  it("uses Brasília midnight for 'hoje'", async () => {
    vi.setSystemTime(new Date("2026-11-02T02:30:00Z")); // ainda 01/11 em Brasília
    fake.onQuery(() => ({ data: [] }));
    await listAudit({ ...NO_FILTERS, period: "hoje" });
    expect(opsOf(pageQuery())).toContain("gte(created_at,2026-11-01T00:00:00-03:00)");
    expect(pageQuery()?.ops.some((op) => op.method === "lt")).toBe(false);
  });

  it("returns null when the page fails", async () => {
    fake.onQuery(() => ({ error: { code: "42501", message: "rls" } }));
    await expect(listAudit(NO_FILTERS)).resolves.toBeNull();
  });
});

describe("listAdminOptions", () => {
  it("lists admins only, by name", async () => {
    fake.onQuery(() => ({ data: [{ id: ADMIN, display_name: "Admin Zé" }] }));
    await expect(listAdminOptions()).resolves.toEqual([{ id: ADMIN, name: "Admin Zé" }]);
    expect(opsOf(fake.queries[0])).toEqual([
      "select(id, display_name)",
      "eq(role,admin)",
      "order(display_name)",
    ]);
    fake.onQuery(() => ({ data: null }));
    await expect(listAdminOptions()).resolves.toEqual([]);
  });
});
