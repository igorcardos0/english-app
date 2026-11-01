import { describe, expect, it } from "vitest";

import { avatarKeySchema, dailyGoalSchema, displayNameSchema, profilePatchSchema } from "./schema";

function firstMessage(result: {
  success: boolean;
  error?: { issues: Array<{ message: string }> };
}): string | undefined {
  return result.error?.issues[0]?.message;
}

describe("displayNameSchema", () => {
  it.each([
    ["Igor", "Igor"],
    ["  Ana   Clara ", "Ana Clara"],
    ["João_P.-2", "João_P.-2"],
    ["Ðøñà", "Ðøñà"],
    ["Ab", "Ab"],
    ["a".repeat(20), "a".repeat(20)],
  ])("accepts %j", (input, expected) => {
    expect(displayNameSchema.parse(input)).toBe(expected);
  });

  it.each([
    ["", "Digite um nome."],
    ["   ", "Digite um nome."],
    ["A", "Use pelo menos 2 caracteres."],
    ["a".repeat(21), "Use no máximo 20 caracteres."],
    ["Igor!", "Use letras, números e espaços."],
    ["Игорь", "Use letras, números e espaços."],
    ["<script>", "Use letras, números e espaços."],
    ["Igor 😀", "Use letras, números e espaços."],
  ])("rejects %j", (input, message) => {
    expect(firstMessage(displayNameSchema.safeParse(input))).toBe(message);
  });

  it("rejects non-strings", () => {
    expect(displayNameSchema.safeParse(42).success).toBe(false);
  });
});

describe("avatarKeySchema", () => {
  it("accepts the 12 selectable avatars", () => {
    for (let i = 1; i <= 12; i += 1) {
      expect(avatarKeySchema.parse(`avatar-${String(i).padStart(2, "0")}`)).toMatch(
        /^avatar-\d{2}$/,
      );
    }
  });

  it.each(["avatar-removed", "avatar-13", "javascript:alert(1)", "", "../avatar-01"])(
    "rejects %j",
    (value) => {
      expect(avatarKeySchema.safeParse(value).success).toBe(false);
    },
  );
});

describe("dailyGoalSchema", () => {
  it.each([
    [5, 5],
    ["10", 10],
    [" 15 ", 15],
  ])("accepts %j", (input, expected) => {
    expect(dailyGoalSchema.parse(input)).toBe(expected);
  });

  it.each([0, 7, 20, "", "abc", "5.5", null, -5])("rejects %j", (value) => {
    expect(dailyGoalSchema.safeParse(value).success).toBe(false);
  });
});

describe("profilePatchSchema", () => {
  it("accepts a partial patch", () => {
    expect(profilePatchSchema.parse({ dailyGoalMinutes: "5" })).toEqual({ dailyGoalMinutes: 5 });
    expect(profilePatchSchema.parse({ completeOnboarding: true, displayName: " Igor " })).toEqual({
      completeOnboarding: true,
      displayName: "Igor",
    });
  });

  it("rejects unknown keys (no role/onboarded_at injection)", () => {
    expect(profilePatchSchema.safeParse({ displayName: "Igor", role: "admin" }).success).toBe(
      false,
    );
    expect(profilePatchSchema.safeParse({ onboarded_at: "2026-01-01" }).success).toBe(false);
  });

  it("requires at least one change", () => {
    expect(profilePatchSchema.safeParse({}).success).toBe(false);
    expect(profilePatchSchema.safeParse({ completeOnboarding: false }).success).toBe(false);
  });

  it("rejects non-objects", () => {
    expect(profilePatchSchema.safeParse(null).success).toBe(false);
    expect(profilePatchSchema.safeParse("displayName=Igor").success).toBe(false);
  });
});
