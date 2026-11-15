import { describe, expect, it } from "vitest";

import {
  addDays,
  currentWeekBounds,
  daysBetween,
  formatDate,
  formatDateTime,
  formatLastAccess,
  formatNumber,
  formatRelative,
  formatShortDate,
  formatShortDateTime,
  formatTime,
  isoDayInSaoPaulo,
  shortId,
} from "./format";

/** Formatação do admin: datas em America/Sao_Paulo (UTC−3, sem horário de verão desde 2019). */
describe("admin date formatting (Brasília)", () => {
  // 02/11/2026 01:30 UTC = 01/11/2026 22:30 em Brasília.
  const lateNight = "2026-11-02T01:30:00Z";

  it("formats timestamps in Brasília, not UTC", () => {
    expect(formatDate(lateNight)).toBe("01/11/2026");
    expect(formatShortDate(lateNight)).toBe("01/11");
    expect(formatDateTime(lateNight)).toBe("01/11/2026 22:30");
    expect(formatShortDateTime(lateNight)).toBe("01/11 22:30");
    expect(formatTime(lateNight)).toBe("22:30");
    expect(formatDate(new Date(lateNight))).toBe("01/11/2026");
  });

  it("reads a calendar day YYYY-MM-DD as is (no time-zone shift)", () => {
    expect(formatDate("2026-12-31")).toBe("31/12/2026");
    expect(formatShortDate("2026-01-05")).toBe("05/01");
  });

  it("shows an em dash for empty or invalid values", () => {
    for (const fn of [
      formatDate,
      formatShortDate,
      formatDateTime,
      formatShortDateTime,
      formatTime,
    ]) {
      expect(fn(null)).toBe("—");
      expect(fn(undefined)).toBe("—");
      expect(fn("")).toBe("—");
      expect(fn("not a date")).toBe("—");
    }
  });

  it("formats numbers in pt-BR, with 0 for non-finite values", () => {
    expect(formatNumber(1234567)).toBe("1.234.567");
    expect(formatNumber(Number.NaN)).toBe("0");
    expect(formatNumber(null)).toBe("0");
    expect(formatNumber(Infinity)).toBe("0");
  });

  it("isoDayInSaoPaulo changes the day at 03:00 UTC", () => {
    expect(isoDayInSaoPaulo(new Date("2026-11-02T02:59:59Z"))).toBe("2026-11-01");
    expect(isoDayInSaoPaulo(new Date("2026-11-02T03:00:00Z"))).toBe("2026-11-02");
  });

  it("adds days across months, years and leap days", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(daysBetween("2026-11-01", "2026-11-07")).toBe(6);
    expect(daysBetween("2026-11-07", "2026-11-01")).toBe(-6);
    expect(daysBetween("2027-12-31", "2028-03-01")).toBe(61);
  });
});

describe("currentWeekBounds (ranking week: Monday..Sunday in Brasília)", () => {
  it.each([
    ["Monday 00:00 BRT", "2026-11-02T03:00:00Z", "2026-11-02", "2026-11-08"],
    ["Sunday 23:59 BRT", "2026-11-09T02:59:00Z", "2026-11-02", "2026-11-08"],
    ["Wednesday", "2026-11-04T15:00:00Z", "2026-11-02", "2026-11-08"],
    ["Sunday in UTC is still Saturday in BRT", "2026-11-01T02:00:00Z", "2026-10-26", "2026-11-01"],
    ["week crossing the year", "2026-12-31T12:00:00Z", "2026-12-28", "2027-01-03"],
  ])("%s", (_label, now, start, end) => {
    expect(currentWeekBounds(new Date(now))).toEqual({ start, end });
  });
});

describe("relative and last access", () => {
  const now = new Date("2026-11-01T15:00:00Z"); // 12:00 em Brasília

  it("formatRelative rounds to minutes, hours and days", () => {
    expect(formatRelative("2026-11-01T14:59:40Z", now)).toBe("agora");
    expect(formatRelative("2026-11-01T15:05:00Z", now)).toBe("agora"); // futuro
    expect(formatRelative("2026-11-01T14:55:00Z", now)).toBe("há 5 min");
    expect(formatRelative("2026-11-01T14:01:00Z", now)).toBe("há 59 min");
    expect(formatRelative("2026-11-01T13:00:00Z", now)).toBe("há 2 h");
    expect(formatRelative("2026-10-31T13:00:00Z", now)).toBe("há 1 dia");
    expect(formatRelative("2026-10-29T15:00:00Z", now)).toBe("há 3 dias");
    expect(formatRelative(null, now)).toBe("—");
  });

  it("formatLastAccess uses the Brasília calendar day", () => {
    expect(formatLastAccess("2026-11-01T03:00:00Z", now)).toBe("hoje");
    expect(formatLastAccess("2026-11-01T02:59:00Z", now)).toBe("ontem");
    expect(formatLastAccess("2026-10-30T12:00:00Z", now)).toBe("30/10");
    expect(formatLastAccess(null, now)).toBe("nunca");
  });

  it("shortId", () => {
    expect(shortId("7f3a1c2d-0000")).toBe("7f3a1c…");
    expect(shortId(null)).toBe("—");
  });
});
