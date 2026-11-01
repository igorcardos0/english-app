import { describe, expect, it } from "vitest";

import { DISPLAY_NAME_MESSAGES, validateDisplayName } from "./display-name";
import { displayNameSchema } from "./schema";

const CASES: unknown[] = [
  "  Ana   Clara ",
  "Ｉｇｏｒ",
  "A",
  "",
  "   ",
  "x".repeat(21),
  "Ana 🙂",
  "João_2.0-b",
  42,
];

describe("validateDisplayName (cliente, sem Zod)", () => {
  it("normaliza e aplica as regras do banco com a microcopy do onboarding", () => {
    expect(validateDisplayName("  Ana   Clara ")).toEqual({ success: true, data: "Ana Clara" });
    expect(validateDisplayName("Ｉｇｏｒ")).toEqual({ success: true, data: "Igor" });
    expect(validateDisplayName("")).toEqual({
      success: false,
      message: DISPLAY_NAME_MESSAGES.required,
    });
    expect(validateDisplayName("A")).toEqual({
      success: false,
      message: DISPLAY_NAME_MESSAGES.tooShort,
    });
    expect(validateDisplayName("x".repeat(21))).toEqual({
      success: false,
      message: DISPLAY_NAME_MESSAGES.tooLong,
    });
    expect(validateDisplayName("Ana 🙂")).toEqual({
      success: false,
      message: DISPLAY_NAME_MESSAGES.charset,
    });
    expect(validateDisplayName(null)).toEqual({
      success: false,
      message: DISPLAY_NAME_MESSAGES.required,
    });
  });

  it("dá o mesmo resultado que o schema Zod do servidor", () => {
    for (const value of CASES) {
      const pure = validateDisplayName(value);
      const zod = displayNameSchema.safeParse(value);
      expect(zod.success, String(value)).toBe(pure.success);
      if (pure.success) expect(zod.data).toBe(pure.data);
      else expect(zod.error?.issues[0]?.message).toBe(pure.message);
    }
  });
});
