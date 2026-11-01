import { describe, expect, it } from "vitest";

import { auditDetailLines, auditReason, detailValueText } from "./audit-details";
import {
  activeAuditFilterCount,
  auditCursorFilter,
  auditPeriodRange,
  auditSearch,
  decodeAuditCursor,
  encodeAuditCursor,
  parseAuditFilters,
} from "./audit-query";

const ADMIN = "a1b2c3d4-0000-4000-8000-000000000001";

describe("audit cursor", () => {
  it("round-trips created_at + id", () => {
    const cursor = { createdAt: "2026-11-01T12:34:56.123456+00:00", id: 42 };
    const encoded = encodeAuditCursor(cursor);
    expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decodeAuditCursor(encoded)).toEqual(cursor);
  });
  it("ignores tampered or malformed cursors", () => {
    expect(decodeAuditCursor("not base64!!")).toBeNull();
    expect(decodeAuditCursor(encodeAuditCursor({ createdAt: "ontem", id: 1 }))).toBeNull();
    expect(decodeAuditCursor(btoa("2026-11-01T12:00:00Z~1),or(id.gt.0"))).toBeNull();
    expect(decodeAuditCursor(btoa("2026-11-01T12:00:00Z~-1"))).toBeNull();
    expect(decodeAuditCursor(null)).toBeNull();
  });
  it("builds the PostgREST keyset filter (created_at desc, id desc)", () => {
    expect(auditCursorFilter({ createdAt: "2026-11-01T12:00:00+00:00", id: 7 })).toBe(
      'created_at.lt."2026-11-01T12:00:00+00:00",and(created_at.eq."2026-11-01T12:00:00+00:00",id.lt.7)',
    );
  });
});

describe("parseAuditFilters", () => {
  it("reads known values and drops unknown ones", () => {
    const filters = parseAuditFilters({
      periodo: "7d",
      acao: "class.create",
      admin: ADMIN.toUpperCase(),
      alvo: "user",
      alvoId: ADMIN,
    });
    expect(filters).toMatchObject({
      period: "7d",
      action: "class.create",
      actorId: ADMIN,
      target: "user",
      targetId: ADMIN,
    });
    const bad = parseAuditFilters({
      periodo: "sempre",
      acao: "drop table",
      admin: "x",
      alvo: "secrets",
      alvoId: "a b",
    });
    expect(bad).toMatchObject({
      period: "tudo",
      action: null,
      actorId: null,
      target: null,
      targetId: null,
    });
    expect(activeAuditFilterCount(bad)).toBe(0);
  });
  it("only keeps custom dates with the custom period", () => {
    expect(parseAuditFilters({ de: "2026-10-01", ate: "2026-10-31" })).toMatchObject({
      from: null,
      to: null,
    });
    expect(
      parseAuditFilters({ periodo: "personalizado", de: "2026-10-01", ate: "2026-02-31" }),
    ).toMatchObject({
      from: "2026-10-01",
      to: null,
    });
  });
  it("round-trips through the URL", () => {
    const filters = parseAuditFilters({ periodo: "30d", acao: "user.ban" });
    expect(auditSearch(filters)).toBe("?periodo=30d&acao=user.ban");
    const cursor = { createdAt: "2026-11-01T12:00:00Z", id: 3 };
    expect(
      parseAuditFilters(Object.fromEntries(new URLSearchParams(auditSearch(filters, cursor))))
        .cursor,
    ).toEqual(cursor);
  });
});

describe("auditPeriodRange (Brasília)", () => {
  const now = new Date("2026-11-01T02:00:00Z"); // 31/10 23:00 em Brasília
  it("uses the São Paulo calendar day", () => {
    expect(auditPeriodRange({ period: "hoje", from: null, to: null }, now)).toEqual({
      since: "2026-10-31T00:00:00-03:00",
      until: null,
    });
    expect(auditPeriodRange({ period: "7d", from: null, to: null }, now).since).toBe(
      "2026-10-25T00:00:00-03:00",
    );
    expect(
      auditPeriodRange({ period: "personalizado", from: "2026-10-01", to: "2026-10-31" }, now),
    ).toEqual({
      since: "2026-10-01T00:00:00-03:00",
      until: "2026-11-01T00:00:00-03:00",
    });
    expect(auditPeriodRange({ period: "tudo", from: null, to: null }, now)).toEqual({
      since: null,
      until: null,
    });
  });
});

describe("audit details as text", () => {
  it("renders before/after pairs and plain values as strings", () => {
    const lines = auditDetailLines({ changes: { pt: ["cosinha", "cozinha"] }, reason: "<b>x</b>" });
    expect(lines).toContainEqual({ label: "Português", before: "cosinha", after: "cozinha" });
    expect(lines).toContainEqual({ label: "Motivo", value: "<b>x</b>" });
    expect(auditReason({ note: "nota" })).toBe("nota");
    expect(detailValueText({ a: 1 })).toBe('{"a":1}');
    expect(detailValueText(true)).toBe("sim");
    expect(auditDetailLines({ from: "student", to: "admin" })).toEqual([
      { label: "Mudança", before: "student", after: "admin" },
    ]);
  });
});
