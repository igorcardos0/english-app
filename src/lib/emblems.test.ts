import { existsSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  DEFAULT_EMBLEM,
  EMBLEM_COLOR_LABELS,
  EMBLEM_COLORS,
  EMBLEM_SYMBOL_LABELS,
  EMBLEM_SYMBOLS,
  emblemSrc,
  isEmblemColor,
  isEmblemSymbol,
} from "./emblems";

describe("emblems allow-list (SR-FE-16)", () => {
  it("builds the asset path for every allowed pair, and every asset exists", () => {
    for (const symbol of EMBLEM_SYMBOLS) {
      for (const color of EMBLEM_COLORS) {
        const src = emblemSrc(symbol, color);
        expect(src).toBe(`/brand/emblems/${symbol}-${color}.svg`);
        expect(existsSync(join(process.cwd(), "public", src))).toBe(true);
      }
    }
  });

  it("falls back to the default pair for anything outside the list", () => {
    const fallback = `/brand/emblems/${DEFAULT_EMBLEM.symbol}-${DEFAULT_EMBLEM.color}.svg`;
    expect(fallback).toBe("/brand/emblems/stars-full.svg");
    expect(emblemSrc("../../etc/passwd", "full")).toBe(fallback);
    expect(emblemSrc("crown", "red")).toBe(fallback);
    expect(emblemSrc('crown" onerror="x', "full")).toBe(fallback);
    expect(emblemSrc(null, undefined)).toBe(fallback);
    expect(emblemSrc(["crown"], "full")).toBe(fallback);
    expect(emblemSrc("CROWN", "full")).toBe(fallback);
  });

  it("type guards and labels", () => {
    expect(isEmblemSymbol("wave")).toBe(true);
    expect(isEmblemSymbol("toString")).toBe(false);
    expect(isEmblemColor("navy")).toBe(true);
    expect(isEmblemColor(1)).toBe(false);
    expect(EMBLEM_SYMBOL_LABELS.crown).toBe("Coroa");
    expect(EMBLEM_SYMBOL_LABELS.stars).toBe("Estrelas");
    expect(EMBLEM_COLOR_LABELS.full).toBe("Colorido");
    expect(Object.keys(EMBLEM_SYMBOL_LABELS)).toHaveLength(8);
    expect(Object.keys(EMBLEM_COLOR_LABELS)).toHaveLength(3);
  });
});
