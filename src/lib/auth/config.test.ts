import { describe, expect, it } from "vitest";

import { PASSWORD_RECOVERY_EMAIL_ENABLED, SIGN_IN_NOTICES, signInNoticeKey } from "./config";

describe("signInNoticeKey (allow-list de /entrar?aviso=)", () => {
  it("accepts only the known keys", () => {
    expect(signInNoticeKey("saiu")).toBe("saiu");
    expect(signInNoticeKey("conta-excluida")).toBe("conta-excluida");
    expect(signInNoticeKey("link-invalido")).toBe("link-invalido");
  });

  it("ignores anything else (never echoes the parameter)", () => {
    for (const value of [
      "",
      "SAIU",
      "<script>alert(1)</script>",
      "toString",
      "__proto__",
      "constructor",
      ["saiu"],
      undefined,
      42,
    ]) {
      expect(signInNoticeKey(value)).toBeNull();
    }
  });

  it("has the spec texts", () => {
    expect(SIGN_IN_NOTICES.saiu.message).toBe("Você saiu da conta.");
    expect(SIGN_IN_NOTICES["conta-excluida"].message).toBe(
      "Sua conta foi excluída. Obrigado por estudar com a gente.",
    );
  });
});

describe("PASSWORD_RECOVERY_EMAIL_ENABLED", () => {
  it("stays off until the project has its own SMTP (docs/infra/smtp.md §6)", () => {
    expect(PASSWORD_RECOVERY_EMAIL_ENABLED).toBe(false);
  });
});
