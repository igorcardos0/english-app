import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  GAME_TIMER_STORAGE_KEY,
  readGameTimerPreference,
  subscribeToGameTimer,
  timerSecondsFor,
  writeGameTimerPreference,
} from "./timer-preference";

beforeEach(() => window.localStorage.clear());

describe("game timer preference", () => {
  it("defaults to 'default' and ignores unknown values", () => {
    expect(readGameTimerPreference()).toBe("default");
    window.localStorage.setItem(GAME_TIMER_STORAGE_KEY, "triple");
    expect(readGameTimerPreference()).toBe("default");
  });

  it("writes, reads back and notifies subscribers", () => {
    const listener = vi.fn();
    const stop = subscribeToGameTimer(listener);
    writeGameTimerPreference("double");
    expect(window.localStorage.getItem(GAME_TIMER_STORAGE_KEY)).toBe("double");
    expect(readGameTimerPreference()).toBe("double");
    expect(listener).toHaveBeenCalledTimes(1);
    stop();
    writeGameTimerPreference("off");
    expect(listener).toHaveBeenCalledTimes(1);
    expect(readGameTimerPreference()).toBe("off");
  });

  it("survives a storage that throws", () => {
    const spy = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(readGameTimerPreference()).toBe("default");
    spy.mockRestore();
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("quota");
    });
    expect(() => writeGameTimerPreference("off")).not.toThrow();
  });

  it("computes the seconds per question", () => {
    expect(timerSecondsFor(10, "default")).toBe(10);
    expect(timerSecondsFor(10, "double")).toBe(20);
    expect(timerSecondsFor(10, "off")).toBeNull();
  });
});
