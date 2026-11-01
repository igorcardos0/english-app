import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CELEBRATED_STORAGE_KEY, wasCelebrated } from "@/lib/progress/celebrated";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/components/ui/lottie-effect", () => ({
  LottieEffect: ({ name }: { name: string }) => <span data-testid={`lottie-${name}`} />,
}));

const { isRecentUnlock } = await import("./class-champion");
const { ClassChampionCelebration, resetClassChampionForTests } =
  await import("./class-champion-celebration");

beforeEach(() => {
  window.localStorage.clear();
  resetClassChampionForTests();
});

describe("class-champion celebration", () => {
  it("only recent unlocks (≤ 7 days) are celebrated", () => {
    const now = new Date("2026-11-09T12:00:00Z");
    expect(isRecentUnlock("2026-11-09T03:05:00Z", now)).toBe(true);
    expect(isRecentUnlock("2026-11-01T12:00:00Z", now)).toBe(false);
    expect(isRecentUnlock(null, now)).toBe(false);
    expect(isRecentUnlock("not a date", now)).toBe(false);
  });

  it("celebrates once per device and marks it", () => {
    const { unmount } = render(<ClassChampionCelebration title="Turma campeã" />);
    expect(screen.getByText("Turma campeã")).toBeInTheDocument();
    expect(wasCelebrated("class-champion")).toBe(true);
    unmount();
    resetClassChampionForTests(); // nova visita
    render(<ClassChampionCelebration title="Turma campeã" />);
    expect(screen.queryByText("Turma campeã")).toBeNull();
    expect(JSON.parse(window.localStorage.getItem(CELEBRATED_STORAGE_KEY)!)).toEqual([
      "class-champion",
    ]);
  });
});
