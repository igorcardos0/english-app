import { act, renderHook } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { createElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { applyMotionPreference } from "@/lib/theme/preferences";

import { useReducedMotion } from "./use-reduced-motion";

type Listener = (event: { matches: boolean }) => void;

function stubMatchMedia(initial: boolean) {
  const listeners = new Set<Listener>();
  const media = {
    matches: initial,
    media: "(prefers-reduced-motion: reduce)",
    addEventListener: (_: string, fn: Listener) => listeners.add(fn),
    removeEventListener: (_: string, fn: Listener) => listeners.delete(fn),
  };
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => media),
  );
  return {
    set(matches: boolean) {
      media.matches = matches;
      for (const fn of listeners) fn({ matches });
    },
    listeners,
  };
}

describe("useReducedMotion", () => {
  beforeEach(() => {
    document.documentElement.removeAttribute("data-motion");
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    document.documentElement.removeAttribute("data-motion");
  });

  it("is false by default and follows the system media query", () => {
    const media = stubMatchMedia(false);
    const { result } = renderHook(() => useReducedMotion());
    expect(result.current).toBe(false);
    act(() => media.set(true));
    expect(result.current).toBe(true);
    act(() => media.set(false));
    expect(result.current).toBe(false);
  });

  it("follows the 'Reduzir animações' preference (data-motion on <html>)", () => {
    stubMatchMedia(false);
    const { result } = renderHook(() => useReducedMotion());
    act(() => applyMotionPreference("reduce"));
    expect(result.current).toBe(true);
    act(() => applyMotionPreference("system"));
    expect(result.current).toBe(false);
  });

  it("reacts to the attribute changed by anything else (MutationObserver)", async () => {
    stubMatchMedia(false);
    const { result } = renderHook(() => useReducedMotion());
    await act(async () => {
      document.documentElement.setAttribute("data-motion", "reduce");
      await Promise.resolve();
    });
    expect(result.current).toBe(true);
  });

  it("unsubscribes on unmount", () => {
    const media = stubMatchMedia(false);
    const { unmount } = renderHook(() => useReducedMotion());
    expect(media.listeners.size).toBe(1);
    unmount();
    expect(media.listeners.size).toBe(0);
  });

  it("is false on the server", () => {
    stubMatchMedia(true);
    function Probe() {
      return createElement("span", null, String(useReducedMotion()));
    }
    expect(renderToString(createElement(Probe))).toContain("false");
  });
});
