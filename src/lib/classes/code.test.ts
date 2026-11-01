import { describe, expect, it } from "vitest";

import { normalizeClassCode, parseClassCode, parseInviteCodeStrict } from "./code";

// O redirecionamento de `/t/[codigo]` é testado em `src/app/t/[codigo]/route.test.ts`.

describe("invite deep link normalization (= join_class_by_code)", () => {
  it("accepts what the RPC accepts", () => {
    expect(parseInviteCodeStrict("raio7k2")).toBe("RAIO-7K2");
    expect(parseInviteCodeStrict("RAIO-7K2")).toBe("RAIO-7K2");
    expect(parseInviteCodeStrict(" raio 7k2 ")).toBe("RAIO-7K2");
    expect(parseInviteCodeStrict("ra.io-7k2")).toBe("RAIO-7K2");
  });

  it("rejects what the RPC rejects (no truncation)", () => {
    expect(parseInviteCodeStrict("RAIO-7K2X")).toBeNull();
    expect(parseInviteCodeStrict("RAIO-K72")).toBeNull();
    expect(parseInviteCodeStrict("RAI-7K2")).toBeNull();
    expect(parseInviteCodeStrict("")).toBeNull();
    expect(parseInviteCodeStrict("x".repeat(40))).toBeNull();
    expect(parseInviteCodeStrict(undefined)).toBeNull();
    // A versão da digitação corta o excesso (o campo); a do link não.
    expect(normalizeClassCode("RAIO-7K2X")).toBe("RAIO-7K2");
    expect(parseClassCode("RAIO-7K2X")).toBe("RAIO-7K2");
  });
});

describe("validateClassCode (campo, sem Zod)", () => {
  it("dá o mesmo resultado que o classCodeSchema do servidor", async () => {
    const { validateClassCode, CLASS_CODE_MESSAGES } = await import("./code");
    const { classCodeSchema } = await import("./schema");
    expect(validateClassCode(" raio 7k2 ")).toEqual({ success: true, data: "RAIO-7K2" });
    expect(validateClassCode("")).toEqual({
      success: false,
      message: CLASS_CODE_MESSAGES.required,
    });
    expect(validateClassCode("RAIO-K72")).toEqual({
      success: false,
      message: CLASS_CODE_MESSAGES.format,
    });
    for (const value of ["raio7k2", "", "RAIO", "RAIO-7K2X", "x".repeat(40), "!!!", 7]) {
      const pure = validateClassCode(value);
      const zod = classCodeSchema.safeParse(value);
      expect(zod.success, String(value)).toBe(pure.success);
      if (pure.success) expect(zod.data).toBe(pure.data);
      else expect(zod.error?.issues[0]?.message).toBe(pure.message);
    }
  });
});
