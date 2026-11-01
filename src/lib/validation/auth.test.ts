import { describe, expect, it } from "vitest";

import {
  AUTH_MESSAGES,
  deleteAccountSchema,
  emailSchema,
  newPasswordSchema,
  signInSchema,
  signUpSchema,
  totpCodeSchema,
  updatePasswordSchema,
  verifyMfaSchema,
} from "./auth";
import { isCommonPassword } from "./common-passwords";
import { correctFieldsMessage, formDataToObject, nextAttempt, zodFieldErrors } from "./form";

function firstMessage(result: { success: boolean; error?: { issues: { message: string }[] } }) {
  return result.success ? null : (result.error?.issues[0]?.message ?? null);
}

const VALID_SIGN_UP = {
  email: "ana@bitenglish.test",
  password: "uma frase bem longa",
  termsAccepted: "on",
  adultConfirmed: "on",
};

describe("emailSchema", () => {
  it("trims, lowercases and accepts a normal address", () => {
    expect(emailSchema.parse("  Ana@BitEnglish.Test ")).toBe("ana@bitenglish.test");
  });

  it("uses the spec messages for empty and malformed values", () => {
    expect(firstMessage(emailSchema.safeParse(""))).toBe(AUTH_MESSAGES.emailRequired);
    expect(firstMessage(emailSchema.safeParse("   "))).toBe(AUTH_MESSAGES.emailRequired);
    expect(firstMessage(emailSchema.safeParse("ana@"))).toBe(AUTH_MESSAGES.emailInvalid);
    expect(firstMessage(emailSchema.safeParse(`${"a".repeat(250)}@x.com`))).toBe(
      AUTH_MESSAGES.emailInvalid,
    );
    expect(firstMessage(emailSchema.safeParse(undefined))).toBe(AUTH_MESSAGES.emailRequired);
  });
});

describe("newPasswordSchema (SR-FE-12)", () => {
  const schema = newPasswordSchema();

  it("requires at least 8 characters", () => {
    expect(firstMessage(schema.safeParse(""))).toBe(AUTH_MESSAGES.newPasswordRequired);
    expect(firstMessage(schema.safeParse("Abc1234"))).toBe(AUTH_MESSAGES.passwordTooShort);
    expect(schema.safeParse("Kx9#mPq2").success).toBe(true);
  });

  it("accepts long pass phrases (64+), spaces and no composition rules", () => {
    expect(
      schema.safeParse("a".repeat(30) + " frase sem número nem símbolo " + "b".repeat(10)).success,
    ).toBe(true);
    expect(schema.safeParse("x".repeat(64)).success).toBe(true);
    expect(schema.safeParse("x".repeat(72)).success).toBe(true);
    expect(firstMessage(schema.safeParse("x".repeat(73)))).toBe(AUTH_MESSAGES.passwordTooLong);
  });

  it("refuses passwords from the local common list (case-insensitive)", () => {
    for (const password of ["12345678", "password", "PassWord1", "senha123", "qwertyuiop"]) {
      expect(firstMessage(schema.safeParse(password))).toBe(AUTH_MESSAGES.passwordCommon);
    }
    expect(isCommonPassword("  Senha123 ")).toBe(true);
    expect(isCommonPassword("correct horse battery")).toBe(false);
  });
});

describe("signUpSchema (SR-FE-29)", () => {
  it("accepts the form data shape (checkboxes as 'on') and the client shape (booleans)", () => {
    expect(signUpSchema.parse(VALID_SIGN_UP)).toMatchObject({
      termsAccepted: true,
      adultConfirmed: true,
    });
    expect(
      signUpSchema.safeParse({ ...VALID_SIGN_UP, termsAccepted: true, adultConfirmed: true })
        .success,
    ).toBe(true);
  });

  it("requires BOTH boxes, with their own messages", () => {
    const withoutTerms = signUpSchema.safeParse({ ...VALID_SIGN_UP, termsAccepted: undefined });
    expect(firstMessage(withoutTerms)).toBe(AUTH_MESSAGES.termsRequired);
    const withoutAdult = signUpSchema.safeParse({ ...VALID_SIGN_UP, adultConfirmed: false });
    expect(firstMessage(withoutAdult)).toBe(AUTH_MESSAGES.adultRequired);
    expect(signUpSchema.safeParse({ ...VALID_SIGN_UP, adultConfirmed: "true" }).success).toBe(
      false,
    );
  });

  it("refuses unknown keys (e.g. a role smuggled in the form)", () => {
    expect(signUpSchema.safeParse({ ...VALID_SIGN_UP, role: "admin" }).success).toBe(false);
  });

  it("only accepts foco=codigo", () => {
    expect(signUpSchema.safeParse({ ...VALID_SIGN_UP, foco: "codigo" }).success).toBe(true);
    expect(signUpSchema.safeParse({ ...VALID_SIGN_UP, foco: "x" }).success).toBe(false);
  });
});

describe("signInSchema / verifyMfaSchema", () => {
  it("only checks that the password exists on sign in", () => {
    expect(signInSchema.safeParse({ email: "a@b.co", password: "1" }).success).toBe(true);
    expect(firstMessage(signInSchema.safeParse({ email: "a@b.co", password: "" }))).toBe(
      AUTH_MESSAGES.passwordRequired,
    );
    expect(signInSchema.safeParse({ email: "a@b.co", password: "x", extra: "1" }).success).toBe(
      false,
    );
  });

  it("accepts a 6-digit TOTP code, also pasted with spaces", () => {
    expect(totpCodeSchema.parse("123 456")).toBe("123456");
    expect(firstMessage(totpCodeSchema.safeParse(""))).toBe(AUTH_MESSAGES.totpRequired);
    expect(firstMessage(totpCodeSchema.safeParse("12345"))).toBe(AUTH_MESSAGES.totpInvalid);
    expect(firstMessage(totpCodeSchema.safeParse("12345a"))).toBe(AUTH_MESSAGES.totpInvalid);
    expect(verifyMfaSchema.safeParse({ code: "123456", factorId: "x" }).success).toBe(false);
  });
});

describe("updatePasswordSchema", () => {
  it("ties the mismatch error to the second field", () => {
    const result = updatePasswordSchema.safeParse({
      password: "Kx9#mPq2zz",
      confirmPassword: "Kx9#mPq2zy",
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]).toMatchObject({
      path: ["confirmPassword"],
      message: AUTH_MESSAGES.passwordMismatch,
    });
  });
});

describe("deleteAccountSchema (SR-FE-18)", () => {
  it("requires the password and EXACTLY 'EXCLUIR'", () => {
    expect(deleteAccountSchema.safeParse({ password: "x", confirmation: "EXCLUIR" }).success).toBe(
      true,
    );
    for (const confirmation of ["excluir", " EXCLUIR", "EXCLUIR ", "Excluir", ""]) {
      expect(firstMessage(deleteAccountSchema.safeParse({ password: "x", confirmation }))).toBe(
        AUTH_MESSAGES.deleteConfirmation,
      );
    }
    expect(
      firstMessage(deleteAccountSchema.safeParse({ password: "", confirmation: "EXCLUIR" })),
    ).toBe(AUTH_MESSAGES.currentPasswordRequired);
  });
});

describe("form helpers", () => {
  it("drops only the React/Next internal fields from FormData", () => {
    const data = new FormData();
    data.set("$ACTION_ID_abc", "");
    data.set("$ACTION_REF_1", "");
    data.set("email", "a@b.co");
    data.set("role", "admin");
    expect(formDataToObject(data)).toEqual({ email: "a@b.co", role: "admin" });
  });

  it("collects the first message per field and announces the count", () => {
    const result = signUpSchema.safeParse({ email: "", password: "" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(zodFieldErrors(result.error)).toMatchObject({
        email: AUTH_MESSAGES.emailRequired,
        password: AUTH_MESSAGES.newPasswordRequired,
        termsAccepted: AUTH_MESSAGES.termsRequired,
      });
    }
    expect(correctFieldsMessage(1)).toBe("Corrija 1 campo para continuar.");
    expect(correctFieldsMessage(3)).toBe("Corrija 3 campos para continuar.");
  });

  it("counts attempts defensively", () => {
    expect(nextAttempt({ status: "idle", attempt: 0 })).toBe(1);
    expect(nextAttempt({ attempt: 4 })).toBe(5);
    expect(nextAttempt({ attempt: -1 })).toBe(1);
    expect(nextAttempt(null)).toBe(1);
  });
});
