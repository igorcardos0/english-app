// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { MAX_TARGETS_PER_RUN, RECORD_RESULTS_MAX_IDS, chunkPushResults, sendStreakReminders } =
  await import("./reminder");

const P256DH = `B${"a".repeat(86)}`;
const AUTH = "abcdefghijklmnopqrstuv";

describe("chunkPushResults (teto de 10.000 ids por chamada de record_push_results)", () => {
  it("o teto de alvos por execução cabe numa chamada só", () => {
    expect(MAX_TARGETS_PER_RUN).toBeLessThanOrEqual(RECORD_RESULTS_MAX_IDS);
    const results = { ok: ["a"], failed: ["b"], gone: ["c"] };
    expect(chunkPushResults(results)).toEqual([results]);
  });

  it("acima do teto divide em lotes ≤ max, gone primeiro, sem perder nenhum id", () => {
    const results = {
      ok: ["o1", "o2", "o3"],
      failed: ["f1", "f2"],
      gone: ["g1", "g2"],
    };
    const batches = chunkPushResults(results, 3);
    expect(batches).toEqual([
      { ok: [], failed: ["f1"], gone: ["g1", "g2"] },
      { ok: ["o1", "o2"], failed: ["f2"], gone: [] },
      { ok: ["o3"], failed: [], gone: [] },
    ]);
    for (const batch of batches) {
      expect(batch.ok.length + batch.failed.length + batch.gone.length).toBeLessThanOrEqual(3);
    }
  });
});

describe("sendStreakReminders → recordResults", () => {
  it("uma chamada com ok/failed/gone; sem alvos, nenhuma", async () => {
    const recordResults = vi.fn(async () => {});
    const target = (id: string) => ({
      subscriptionId: id,
      endpoint: `https://fcm.googleapis.com/fcm/send/${id}`,
      p256dh: P256DH,
      authKey: AUTH,
    });
    const summary = await sendStreakReminders({
      claimTargets: async () => [target("ok"), target("gone"), target("boom")],
      send: async (t) =>
        t.subscriptionId === "ok"
          ? { ok: true }
          : { ok: false, statusCode: t.subscriptionId === "gone" ? 410 : 500 },
      recordResults,
    });
    expect(summary).toEqual({ targets: 3, sent: 1, removed: 1, failed: 1, skipped: 0 });
    expect(recordResults).toHaveBeenCalledTimes(1);
    expect(recordResults).toHaveBeenCalledWith({ ok: ["ok"], failed: ["boom"], gone: ["gone"] });

    recordResults.mockClear();
    await sendStreakReminders({ claimTargets: async () => [], send: vi.fn(), recordResults });
    expect(recordResults).not.toHaveBeenCalled();
  });
});
