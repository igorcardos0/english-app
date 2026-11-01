import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CELEBRATED_STORAGE_KEY, markCelebrated, wasCelebrated } from "./celebrated";

beforeEach(() => window.localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe("celebrated achievements (per device)", () => {
  it("marks once and remembers, independent of bt-achievements-seen", () => {
    expect(wasCelebrated("class-champion")).toBe(false);
    markCelebrated("class-champion");
    markCelebrated("class-champion");
    expect(wasCelebrated("class-champion")).toBe(true);
    expect(wasCelebrated("fast-talker")).toBe(false);
    expect(JSON.parse(window.localStorage.getItem(CELEBRATED_STORAGE_KEY)!)).toEqual([
      "class-champion",
    ]);
    expect(window.localStorage.getItem("bt-achievements-seen")).toBeNull();
  });

  it("ignores corrupted storage and non-string entries", () => {
    window.localStorage.setItem(CELEBRATED_STORAGE_KEY, "{not json");
    expect(wasCelebrated("class-champion")).toBe(false);
    window.localStorage.setItem(CELEBRATED_STORAGE_KEY, JSON.stringify([1, null, "fast-talker"]));
    expect(wasCelebrated("fast-talker")).toBe(true);
  });

  it("never throws when storage is unavailable", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(() => markCelebrated("class-champion")).not.toThrow();
    expect(wasCelebrated("class-champion")).toBe(false);
  });
});
