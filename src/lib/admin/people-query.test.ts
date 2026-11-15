import { describe, expect, it } from "vitest";

import { currentWeekBounds, formatLastAccess } from "./format";
import {
  activePeopleFilterCount,
  parsePeopleFilters,
  peopleSearch,
  PEOPLE_PAGE_SIZE,
} from "./people-query";
import { personActionRules } from "./rules";

const CLASS = "c0000000-0000-4000-8000-000000000001";

describe("people filters", () => {
  it("parses the URL and ignores invalid values", () => {
    expect(
      parsePeopleFilters({
        q: "  ana ",
        turma: CLASS,
        status: "banida",
        papel: "admin",
        ordem: "nome",
        pagina: "3",
      }),
    ).toEqual({
      q: "ana",
      classFilter: { kind: "class", id: CLASS },
      status: "banned",
      role: "admin",
      order: "name",
      page: 3,
    });
    expect(
      parsePeopleFilters({ turma: "x", status: "?", papel: "root", ordem: "xp", pagina: "-1" }),
    ).toMatchObject({
      classFilter: { kind: "all" },
      status: null,
      role: null,
      order: "last_access",
      page: 1,
    });
    expect(parsePeopleFilters({ q: "x".repeat(150) }).q).toHaveLength(100);
  });

  it("parses the order (ordem): acesso is the default, nome and cadastro", () => {
    expect(parsePeopleFilters({}).order).toBe("last_access");
    expect(parsePeopleFilters({ ordem: "acesso" }).order).toBe("last_access");
    expect(parsePeopleFilters({ ordem: "nome" }).order).toBe("name");
    expect(parsePeopleFilters({ ordem: ["cadastro", "nome"] }).order).toBe("created");
  });

  it("round-trips through the URL", () => {
    const filters = parsePeopleFilters({
      q: "ana",
      turma: "sem",
      status: "suspensa",
      papel: "aluno",
      ordem: "cadastro",
    });
    expect(
      parsePeopleFilters(Object.fromEntries(new URLSearchParams(peopleSearch(filters, 2)))),
    ).toEqual({
      ...filters,
      page: 2,
    });
  });

  it("keeps the default order and page 1 out of the URL", () => {
    expect(peopleSearch(parsePeopleFilters({}))).toBe("");
    expect(peopleSearch(parsePeopleFilters({ ordem: "acesso", pagina: "1" }))).toBe("");
    expect(peopleSearch(parsePeopleFilters({ ordem: "nome" }))).toBe("?ordem=nome");
    expect(peopleSearch(parsePeopleFilters({ q: "ana", ordem: "cadastro" }), 3)).toBe(
      "?q=ana&ordem=cadastro&pagina=3",
    );
  });

  it("does not count the order as an active filter", () => {
    expect(activePeopleFilterCount(parsePeopleFilters({ ordem: "nome" }))).toBe(0);
    expect(
      activePeopleFilterCount(
        parsePeopleFilters({ turma: "sem", status: "ativa", papel: "admin", ordem: "cadastro" }),
      ),
    ).toBe(3);
  });

  it("pages by 25", () => {
    expect(PEOPLE_PAGE_SIZE).toBe(25);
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
