import { describe, expect, it } from "vitest";

import { fromRow, isUuid, toMessageRow } from "./types";

const ID = "11111111-1111-4111-8111-111111111111";
const ROOM = "22222222-2222-4222-8222-222222222222";
const SENDER = "33333333-3333-4333-8333-333333333333";

const row = {
  id: ID,
  room_id: ROOM,
  sender_id: SENDER,
  body: "Hi!",
  created_at: "2026-11-01T12:00:00Z",
  deleted_at: null,
};

describe("toMessageRow (Realtime payload is external data)", () => {
  it("accepts a well-formed row and normalizes a missing deleted_at to null", () => {
    expect(toMessageRow(row)).toEqual(row);
    const withoutDeleted: Record<string, unknown> = { ...row, deleted_by: "admin" };
    delete withoutDeleted.deleted_at;
    expect(toMessageRow(withoutDeleted)).toEqual(row);
    expect(toMessageRow({ ...row, sender_id: null })).toEqual({ ...row, sender_id: null });
  });

  it.each([
    ["null", null],
    ["a string", "row"],
    ["a bad id", { ...row, id: "1" }],
    ["a bad room", { ...row, room_id: undefined }],
    ["a bad sender", { ...row, sender_id: "admin" }],
    ["a non-string body", { ...row, body: { html: "<img onerror>" } }],
    ["a missing created_at", { ...row, created_at: 0 }],
    ["a numeric deleted_at", { ...row, deleted_at: 1 }],
  ])("rejects %s", (_label, value) => {
    expect(toMessageRow(value)).toBeNull();
  });

  it("fromRow maps to the UI shape and isUuid is case-insensitive", () => {
    expect(fromRow(row)).toEqual({
      id: ID,
      roomId: ROOM,
      senderId: SENDER,
      body: "Hi!",
      createdAt: "2026-11-01T12:00:00Z",
      deletedAt: null,
    });
    expect(isUuid(ID.toUpperCase())).toBe(true);
    expect(isUuid(`${ID}x`)).toBe(false);
    expect(isUuid(42)).toBe(false);
  });
});
