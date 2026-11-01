import { describe, expect, it } from "vitest";

import { currentWeekBounds, formatLastAccess } from "./format";
import {
  matchesPeopleFilters,
  paginate,
  parsePeopleFilters,
  peopleSearch,
  sortByLastAccess,
  type PersonRow,
} from "./people-query";
import { personActionRules } from "./rules";

const CLASS = "c0000000-0000-4000-8000-000000000001";

function row(overrides: Partial<PersonRow>): PersonRow {
  return {
    id: "u1",
    email: "a@b.test",
    display_name: "Ana",
    avatar_key: "avatar-01",
    role: "student",
    class_id: null,
    class_name: null,
    created_at: "2026-10-01T00:00:00Z",
    last_sign_in_at: null,
    suspended_until: null,
    banned: false,
    xp_total: 0,
    current_streak: 0,
    last_active_date: null,
    ...overrides,
  };
}

describe("people filters", () => {
  it("parses the URL and ignores invalid values", () => {
    expect(
      parsePeopleFilters({
        q: "  ana ",
        turma: CLASS,
        status: "banida",
        papel: "admin",
        pagina: "3",
      }),
    ).toEqual({
      q: "ana",
      classFilter: { kind: "class", id: CLASS },
      status: "banned",
      role: "admin",
      page: 3,
    });
    expect(
      parsePeopleFilters({ turma: "x", status: "?", papel: "root", pagina: "-1" }),
    ).toMatchObject({
      classFilter: { kind: "all" },
      status: null,
      role: null,
      page: 1,
    });
    expect(parsePeopleFilters({ q: "x".repeat(150) }).q).toHaveLength(100);
  });
  it("round-trips through the URL", () => {
    const filters = parsePeopleFilters({
      q: "ana",
      turma: "sem",
      status: "suspensa",
      papel: "aluno",
    });
    expect(
      parsePeopleFilters(Object.fromEntries(new URLSearchParams(peopleSearch(filters, 2)))),
    ).toEqual({
      ...filters,
      page: 2,
    });
  });
  it("applies Turma/Status/Papel in memory", () => {
    const rows = [
      row({ id: "a", class_id: CLASS }),
      row({ id: "b", banned: true }),
      row({ id: "c", role: "admin" }),
    ];
    const pick = (params: Record<string, string>) =>
      rows.filter((r) => matchesPeopleFilters(r, parsePeopleFilters(params))).map((r) => r.id);
    expect(pick({ turma: CLASS })).toEqual(["a"]);
    expect(pick({ turma: "sem" })).toEqual(["b", "c"]);
    expect(pick({ status: "banida" })).toEqual(["b"]);
    expect(pick({ status: "ativa" })).toEqual(["a", "c"]);
    expect(pick({ papel: "admin" })).toEqual(["c"]);
  });
  it("sorts by last access desc and paginates by 25", () => {
    const sorted = sortByLastAccess([
      row({ id: "old", last_sign_in_at: "2026-10-01T00:00:00Z" }),
      row({ id: "never" }),
      row({ id: "new", last_sign_in_at: "2026-10-30T00:00:00Z" }),
    ]);
    expect(sorted.map((r) => r.id)).toEqual(["new", "old", "never"]);
    const page = paginate(
      Array.from({ length: 60 }, (_, i) => i),
      3,
    );
    expect(page).toMatchObject({ page: 3, pageCount: 3, total: 60 });
    expect(page.items).toHaveLength(10);
    expect(paginate([], 5)).toMatchObject({ page: 1, pageCount: 1, total: 0 });
  });
});

describe("format helpers", () => {
  it("computes the Monday..Sunday week in Brasília", () => {
    expect(currentWeekBounds(new Date("2026-11-01T12:00:00Z"))).toEqual({
      start: "2026-10-26",
      end: "2026-11-01",
    });
    expect(currentWeekBounds(new Date("2026-11-02T12:00:00Z"))).toEqual({
      start: "2026-11-02",
      end: "2026-11-08",
    });
  });
  it("formats the last access", () => {
    const now = new Date("2026-11-01T15:00:00Z");
    expect(formatLastAccess("2026-11-01T13:00:00Z", now)).toBe("hoje");
    expect(formatLastAccess("2026-10-31T13:00:00Z", now)).toBe("ontem");
    expect(formatLastAccess(null, now)).toBe("nunca");
  });
});

describe("personActionRules", () => {
  const base = {
    selfId: "me",
    targetId: "other",
    targetRole: "student" as const,
    hasClass: true,
    suspended: false,
    banned: false,
  };
  it("disables everything on the own account with the spec text", () => {
    const rules = personActionRules({ ...base, targetId: "me", targetRole: "admin" });
    for (const rule of Object.values(rules)) {
      expect(rule).toEqual({
        enabled: false,
        reason: "Você não pode fazer isso com a sua própria conta.",
      });
    }
  });
  it("blocks suspend/ban on another admin but keeps role and class actions", () => {
    const rules = personActionRules({ ...base, targetRole: "admin" });
    expect(rules.suspend.enabled).toBe(false);
    expect(rules.ban.enabled).toBe(false);
    expect(rules.suspend.reason).toBe("Não é possível banir ou suspender um administrador.");
    expect(rules.setRole.enabled).toBe(true);
    expect(rules.moveClass.enabled).toBe(true);
    expect(rules.deleteAccount.enabled).toBe(true);
  });
  it("reflects the current state of the student", () => {
    const rules = personActionRules({ ...base, hasClass: false, suspended: true, banned: true });
    expect(rules.removeFromClass.enabled).toBe(false);
    expect(rules.liftSuspension.enabled).toBe(true);
    expect(rules.unban.enabled).toBe(true);
    expect(rules.ban.enabled).toBe(false);
  });
});
