import { describe, expect, it } from "vitest";

import {
  buildTimeline,
  formatDayLabel,
  formatPreviewTime,
  formatTime,
  type TimelineItem,
} from "./timeline";
import type { ChatMessage } from "./types";

const ANA = "33333333-3333-4333-8333-333333333333";
const BIA = "44444444-4444-4444-8444-444444444444";
// 01/11/2026 15:00 em Brasília (UTC-3).
const NOW = Date.parse("2026-11-01T18:00:00Z");

function msg(id: string, at: string, senderId: string | null = ANA): ChatMessage {
  return { id, roomId: "r", senderId, body: id, createdAt: at, deletedAt: null };
}

function describeItem(item: TimelineItem): string {
  if (item.type === "message") return `${item.key}:${item.firstOfGroup}`;
  return item.type === "day" ? item.label : "unread";
}

describe("datas em America/Sao_Paulo", () => {
  it("hora e rótulos de dia", () => {
    expect(formatTime("2026-11-01T17:32:00Z")).toBe("14:32");
    expect(formatDayLabel("2026-11-01T12:00:00Z", NOW)).toBe("Hoje");
    expect(formatDayLabel("2026-10-31T12:00:00Z", NOW)).toBe("Ontem");
    expect(formatDayLabel("2026-10-12T12:00:00Z", NOW)).toBe("12/10");
    // 01:30 UTC do dia 1 ainda é dia 31 em Brasília.
    expect(formatDayLabel("2026-11-01T01:30:00Z", NOW)).toBe("Ontem");
  });

  it("hora da prévia na lista", () => {
    expect(formatPreviewTime("2026-11-01T17:32:00Z", NOW)).toBe("14:32");
    expect(formatPreviewTime("2026-10-31T17:32:00Z", NOW)).toBe("ontem");
    expect(formatPreviewTime("2026-10-12T17:32:00Z", NOW)).toBe("12/10");
  });
});

describe("buildTimeline", () => {
  it("separador por dia e agrupamento por autor com menos de 5 min", () => {
    const items = buildTimeline(
      [
        msg("a", "2026-10-31T15:00:00Z"),
        msg("b", "2026-11-01T15:00:00Z"),
        msg("c", "2026-11-01T15:04:59Z"),
        msg("d", "2026-11-01T15:10:00Z"),
        msg("e", "2026-11-01T15:10:30Z", BIA),
      ],
      { now: NOW },
    );
    expect(items.map(describeItem)).toEqual([
      "Ontem",
      "a:true",
      "Hoje",
      "b:true",
      "c:false",
      "d:true",
      "e:true",
    ]);
  });

  it("marcador de não lidas antes da 1ª não lida (e quebra o grupo)", () => {
    const items = buildTimeline(
      [msg("a", "2026-11-01T15:00:00Z"), msg("b", "2026-11-01T15:01:00Z")],
      { now: NOW, unreadFromId: "b" },
    );
    expect(items.map((i) => i.type)).toEqual(["day", "message", "unread", "message"]);
    expect(items[3]).toMatchObject({ firstOfGroup: true });
  });
});
