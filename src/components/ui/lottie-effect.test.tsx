import { act, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { loadAnimation, animations } = vi.hoisted(() => {
  type Handler = () => void;
  const animations: Array<{
    options: Record<string, unknown>;
    destroy: ReturnType<typeof vi.fn>;
    goToAndStop: ReturnType<typeof vi.fn>;
    fire: (event: string) => void;
  }> = [];
  const loadAnimation = vi.fn((options: Record<string, unknown>) => {
    const handlers = new Map<string, Handler[]>();
    const item = {
      options,
      isLoaded: true,
      totalFrames: 12,
      destroy: vi.fn(),
      goToAndStop: vi.fn(),
      addEventListener: (event: string, fn: Handler) => {
        handlers.set(event, [...(handlers.get(event) ?? []), fn]);
      },
      fire: (event: string) => handlers.get(event)?.forEach((fn) => fn()),
    };
    animations.push(item);
    return item;
  });
  return { loadAnimation, animations };
});

vi.mock("lottie-web/build/player/lottie_light", () => ({ default: { loadAnimation } }));

import {
  LOTTIE_REDUCED_DEFAULT,
  LOTTIE_STATIC_VISIBLE_MS,
  LottieEffect,
  resetLottieCacheForTests,
} from "./lottie-effect";

const fetchMock = vi.fn(async (url: string) => ({
  ok: true,
  status: 200,
  json: async () => ({ v: "5.7.4", url, layers: [] }),
}));

function setReducedMotion(on: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      matches: on,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    })),
  );
}

describe("LottieEffect", () => {
  beforeEach(() => {
    resetLottieCacheForTests();
    animations.length = 0;
    loadAnimation.mockClear();
    fetchMock.mockClear();
    vi.stubGlobal("fetch", fetchMock);
    setReducedMotion(false);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("loads the player and the JSON on demand and plays it with the svg renderer", async () => {
    const { container } = render(<LottieEffect name="correct-answer" />);
    const box = container.querySelector('[data-lottie="correct-answer"]');
    expect(box).toHaveAttribute("aria-hidden", "true");
    expect(box).toHaveClass("size-art-sm");
    await waitFor(() => expect(loadAnimation).toHaveBeenCalledTimes(1));
    expect(fetchMock).toHaveBeenCalledWith("/brand/lottie/correct-answer.json", {
      credentials: "same-origin",
    });
    const options = animations[0]!.options;
    expect(options).toMatchObject({ renderer: "svg", loop: false, autoplay: true });
    expect(options.container).toBeInstanceOf(HTMLElement);
  });

  it("fetches each file once (in-memory cache) and gives each player its own copy", async () => {
    render(
      <>
        <LottieEffect name="glitch-error" />
        <LottieEffect name="glitch-error" size="md" />
      </>,
    );
    await waitFor(() => expect(loadAnimation).toHaveBeenCalledTimes(2));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(animations[0]!.options.animationData).not.toBe(animations[1]!.options.animationData);
  });

  it("calls onComplete at the end and destroys the animation on unmount", async () => {
    const onComplete = vi.fn();
    const { unmount } = render(<LottieEffect name="bit-confetti" onComplete={onComplete} />);
    await waitFor(() => expect(loadAnimation).toHaveBeenCalled());
    act(() => animations[0]!.fire("complete"));
    expect(onComplete).toHaveBeenCalledTimes(1);
    unmount();
    expect(animations[0]!.destroy).toHaveBeenCalledTimes(1);
  });

  it("does not create the player if unmounted before the load finishes", async () => {
    const { unmount } = render(<LottieEffect name="xp-coin-fly" />);
    unmount();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(loadAnimation).not.toHaveBeenCalled();
  });

  it("keeps the reserved box empty and completes when the file fails", async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 404, json: async () => ({}) } as never);
    const onComplete = vi.fn();
    render(<LottieEffect name="card-flip" onComplete={onComplete} />);
    await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1));
    expect(loadAnimation).not.toHaveBeenCalled();
  });

  it("exports the reduced-motion map of the 8 files", () => {
    expect(LOTTIE_REDUCED_DEFAULT).toEqual({
      "correct-answer": "check",
      "glitch-error": "hide",
      "xp-coin-fly": "hide",
      "bit-confetti": "hide",
      "card-flip": "hide",
      "level-up": "last-frame",
      "heart-break": "heart-empty",
      "streak-fire-loop": "last-frame",
    });
  });

  describe("with reduced motion", () => {
    beforeEach(() => setReducedMotion(true));

    it("hides glitch-error and completes at once, without loading anything", async () => {
      const onComplete = vi.fn();
      const { container } = render(<LottieEffect name="glitch-error" onComplete={onComplete} />);
      expect(container).toBeEmptyDOMElement();
      expect(onComplete).toHaveBeenCalledTimes(1);
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      expect(fetchMock).not.toHaveBeenCalled();
      expect(loadAnimation).not.toHaveBeenCalled();
    });

    it("shows the static check for correct-answer for duration.base", () => {
      vi.useFakeTimers();
      try {
        const onComplete = vi.fn();
        const { container } = render(
          <LottieEffect name="correct-answer" onComplete={onComplete} />,
        );
        const img = container.querySelector("img");
        expect(img?.getAttribute("src")).toContain("/brand/icons/actions/check.svg");
        expect(onComplete).not.toHaveBeenCalled();
        act(() => vi.advanceTimersByTime(LOTTIE_STATIC_VISIBLE_MS));
        expect(onComplete).toHaveBeenCalledTimes(1);
        expect(fetchMock).not.toHaveBeenCalled();
      } finally {
        vi.useRealTimers();
      }
    });

    it("shows the empty heart for heart-break", () => {
      const { container } = render(<LottieEffect name="heart-break" size="md" />);
      expect(container.querySelector("img")?.getAttribute("src")).toContain(
        "/brand/icons/gamification/heart-empty.svg",
      );
    });

    it("stops level-up on the last frame without autoplay", async () => {
      const onComplete = vi.fn();
      render(<LottieEffect name="level-up" size="lg" onComplete={onComplete} />);
      await waitFor(() => expect(loadAnimation).toHaveBeenCalledTimes(1));
      expect(animations[0]!.options).toMatchObject({ autoplay: false, loop: false });
      expect(animations[0]!.goToAndStop).toHaveBeenCalledWith(11, true);
      expect(onComplete).toHaveBeenCalledTimes(1);
    });

    it("accepts a custom static node and the 'hide' override", () => {
      const { getByText, rerender, container } = render(
        <LottieEffect name="level-up" reducedMotion={<span>parado</span>} />,
      );
      expect(getByText("parado")).toBeInTheDocument();
      rerender(<LottieEffect name="streak-fire-loop" reducedMotion="hide" />);
      expect(container).toBeEmptyDOMElement();
    });
  });
});
