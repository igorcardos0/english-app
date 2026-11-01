import { describe, expect, it } from "vitest";

import { AVATARS, DEFAULT_AVATAR_KEY, avatarSrc, getAvatar, isAvatarKey } from "./avatars";

describe("AVATARS", () => {
  it("lists only the 12 selectable avatars from avatars.json", () => {
    expect(AVATARS).toHaveLength(12);
    expect(AVATARS.map((avatar) => avatar.key)).not.toContain("avatar-removed");
    for (const avatar of AVATARS) {
      expect(avatar.src).toBe(`/brand/avatars/${avatar.key}.svg`);
      expect(avatar.alt.length).toBeGreaterThan(5);
    }
  });
});

describe("avatarSrc (SR-FE-16)", () => {
  it("maps a known key to its file", () => {
    expect(avatarSrc("avatar-07")).toBe("/brand/avatars/avatar-07.svg");
  });

  it.each([
    "javascript:alert(1)",
    "avatar-13",
    "avatar-removed",
    "../../etc/passwd",
    "avatar-01.svg",
    "https://evil.example/a.svg",
    "",
    null,
    undefined,
    42,
    { key: "avatar-02" },
  ])("falls back to the default avatar for %j", (value) => {
    expect(avatarSrc(value)).toBe(`/brand/avatars/${DEFAULT_AVATAR_KEY}.svg`);
  });

  it("does not trust inherited properties", () => {
    expect(isAvatarKey("constructor")).toBe(false);
    expect(getAvatar("__proto__").key).toBe(DEFAULT_AVATAR_KEY);
  });
});
