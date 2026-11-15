import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  MOTION_STORAGE_KEY,
  THEME_STORAGE_KEY,
  applyMotionPreference,
  applyThemePreference,
  isThemePreference,
  readMotionPreference,
  readThemePreference,
  shouldReduceMotion,
  subscribeToPreferences,
  systemPrefersReducedMotion,
} from "./preferences";

type MediaListener = () => void;

function stubMatchMedia(matches: boolean) {
  const listeners = new Set<MediaListener>();
  const media = {
    matches,
    addEventListener: (_type: string, listener: MediaListener) => listeners.add(listener),
    removeEventListener: (_type: string, listener: MediaListener) => listeners.delete(listener),
  };
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => media),
  );
  return { listeners };
}

beforeEach(() => {
  window.localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.removeAttribute("data-motion");
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("theme preference", () => {
  it("defaults to system and ignores unknown stored values", () => {
    expect(readThemePreference()).toBe("system");
    window.localStorage.setItem(THEME_STORAGE_KEY, "sepia");
    expect(readThemePreference()).toBe("system");
    expect(isThemePreference("dark")).toBe(true);
    expect(isThemePreference(1)).toBe(false);
  });

  it("applies dark/light on <html>, stores it and notifies listeners; system removes the attribute", () => {
    const onChange = vi.fn();
    stubMatchMedia(false);
    const unsubscribe = subscribeToPreferences(onChange);
    applyThemePreference("dark");
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    expect(readThemePreference()).toBe("dark");
    applyThemePreference("system");
    expect(document.documentElement.hasAttribute("data-theme")).toBe(false);
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("system");
    expect(onChange).toHaveBeenCalledTimes(2);
    unsubscribe();
    applyThemePreference("light");
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it("still applies the attribute when storage is unavailable (private mode)", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("QuotaExceededError");
    });
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("SecurityError");
    });
    applyThemePreference("light");
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    expect(readThemePreference()).toBe("system");
    expect(readMotionPreference()).toBe("system");
  });
});

describe("motion preference (brand-guide §8)", () => {
  it("stores reduce/system and toggles data-motion", () => {
    applyMotionPreference("reduce");
    expect(document.documentElement.dataset.motion).toBe("reduce");
    expect(window.localStorage.getItem(MOTION_STORAGE_KEY)).toBe("reduce");
    expect(readMotionPreference()).toBe("reduce");
    expect(shouldReduceMotion()).toBe(true);
    applyMotionPreference("system");
    expect(document.documentElement.hasAttribute("data-motion")).toBe(false);
    expect(readMotionPreference()).toBe("system");
  });

  it("combines the OS setting with the app setting", () => {
    stubMatchMedia(true);
    expect(systemPrefersReducedMotion()).toBe(true);
    expect(shouldReduceMotion()).toBe(true);
    stubMatchMedia(false);
    expect(shouldReduceMotion()).toBe(false);
  });

  it("works without matchMedia", () => {
    vi.stubGlobal("matchMedia", undefined);
    expect(systemPrefersReducedMotion()).toBe(false);
    const onChange = vi.fn();
    const unsubscribe = subscribeToPreferences(onChange);
    window.dispatchEvent(new Event("storage"));
    expect(onChange).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it("reacts to OS changes and other tabs, and unsubscribes from all of them", () => {
    const { listeners } = stubMatchMedia(false);
    const onChange = vi.fn();
    const unsubscribe = subscribeToPreferences(onChange);
    expect(listeners.size).toBe(1);
    for (const listener of listeners) listener();
    window.dispatchEvent(new Event("storage"));
    expect(onChange).toHaveBeenCalledTimes(2);
    unsubscribe();
    expect(listeners.size).toBe(0);
    window.dispatchEvent(new Event("storage"));
    expect(onChange).toHaveBeenCalledTimes(2);
  });
});
