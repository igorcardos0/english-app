import { beforeEach, describe, expect, it, vi } from "vitest";

import { AUTH_MESSAGES } from "@/lib/validation/auth";
import { IDLE_FORM_STATE } from "@/lib/validation/form";

import { AUTH_ERROR_MESSAGES } from "./auth-errors";

/**
 * Bordas dos fluxos de conta que o `flows.test.ts` não cobre: recuperação de senha LIGADA (resposta neutra, SR-FE-10),
 * erros de troca de senha, MFA sem fator e falhas de rede. A recuperação está desligada em `config.ts` enquanto não
 * há SMTP próprio; aqui ela é ligada pelo mock para testar o caminho que vai ao ar quando o SMTP existir.
 */
vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(),
  getSessionUser: vi.fn(),
  hasRecoverySession: vi.fn(),
  signUp: vi.fn(),
  signInWithPassword: vi.fn(),
  listFactors: vi.fn(),
  challengeAndVerify: vi.fn(),
  resetPasswordForEmail: vi.fn(),
  updateUser: vi.fn(),
  signOut: vi.fn(),
  createClient: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));

vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("@/lib/env", () => ({
  getPublicEnv: () => ({ NEXT_PUBLIC_SITE_URL: "https://bitenglish.example" }),
}));
vi.mock("@/lib/auth/config", async () => {
  const actual = await vi.importActual<typeof import("@/lib/auth/config")>("@/lib/auth/config");
  return { ...actual, PASSWORD_RECOVERY_EMAIL_ENABLED: true };
});
vi.mock("@/lib/auth/dal", () => ({
  requireUser: mocks.requireUser,
  getSessionUser: mocks.getSessionUser,
}));
vi.mock("@/lib/account/recovery-session", () => ({ hasRecoverySession: mocks.hasRecoverySession }));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));

const {
  requestPasswordResetAction,
  signInAction,
  signUpAction,
  updatePasswordAction,
  verifyMfaAction,
} = await import("./flows");

const USER = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "ana@bitenglish.test",
  aal: "aal1",
};
const NEW_PASSWORD = { password: "uma frase longa", confirmPassword: "uma frase longa" };

function form(values: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

beforeEach(() => {
  for (const fn of Object.values(mocks))
    if (typeof fn === "function" && "mockReset" in fn) fn.mockReset();
  mocks.redirect.mockImplementation((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  });
  mocks.requireUser.mockResolvedValue(USER);
  mocks.getSessionUser.mockResolvedValue(USER);
  mocks.hasRecoverySession.mockResolvedValue(true);
  mocks.signOut.mockResolvedValue({ error: null });
  mocks.createClient.mockImplementation(async () => ({
    auth: {
      signUp: mocks.signUp,
      signInWithPassword: mocks.signInWithPassword,
      resetPasswordForEmail: mocks.resetPasswordForEmail,
      updateUser: mocks.updateUser,
      signOut: mocks.signOut,
      mfa: { listFactors: mocks.listFactors, challengeAndVerify: mocks.challengeAndVerify },
    },
  }));
});

describe("requestPasswordResetAction with recovery e-mail enabled (SR-FE-10)", () => {
  it("sends the link to the callback and answers with the neutral confirmation", async () => {
    mocks.resetPasswordForEmail.mockResolvedValue({ data: {}, error: null });
    const result = await requestPasswordResetAction(
      IDLE_FORM_STATE,
      form({ email: " Ana@BitEnglish.test " }),
    );
    expect(result).toMatchObject({ status: "success", attempt: 1 });
    const [email, options] = mocks.resetPasswordForEmail.mock.calls[0] as [
      string,
      { redirectTo: string },
    ];
    expect(email.toLowerCase()).toBe("ana@bitenglish.test");
    expect(options).toEqual({
      redirectTo: "https://bitenglish.example/auth/callback?next=/redefinir-senha",
    });
  });

  it("gives the same answer for an unknown e-mail, an Auth error or no answer at all", async () => {
    mocks.resetPasswordForEmail.mockResolvedValue({
      data: null,
      error: { code: "user_not_found", status: 400 },
    });
    const unknown = await requestPasswordResetAction(
      IDLE_FORM_STATE,
      form({ email: "x@bitenglish.test" }),
    );
    mocks.resetPasswordForEmail.mockRejectedValue(new Error("fetch failed"));
    const offline = await requestPasswordResetAction(
      IDLE_FORM_STATE,
      form({ email: "x@bitenglish.test" }),
    );
    expect(unknown).toEqual(offline);
    expect(unknown.status).toBe("success");
    expect(unknown.message).toBeUndefined();
  });

  it("only reveals the sending limit", async () => {
    mocks.resetPasswordForEmail.mockResolvedValue({
      data: null,
      error: { code: "over_email_send_rate_limit", status: 429 },
    });
    await expect(
      requestPasswordResetAction(IDLE_FORM_STATE, form({ email: "ana@bitenglish.test" })),
    ).resolves.toMatchObject({ status: "error", message: AUTH_ERROR_MESSAGES.tooManyRequests });
  });

  it("validates the e-mail before calling the Auth", async () => {
    const result = await requestPasswordResetAction(
      IDLE_FORM_STATE,
      form({ email: "not-an-email" }),
    );
    expect(result.status).toBe("error");
    expect(result.fieldErrors?.email).toBe(AUTH_ERROR_MESSAGES.emailInvalid);
    expect(mocks.resetPasswordForEmail).not.toHaveBeenCalled();
  });
});

describe("updatePasswordAction error paths", () => {
  it("returns 'expired' without a session (the recovery link expired)", async () => {
    mocks.getSessionUser.mockResolvedValue(null);
    await expect(updatePasswordAction(IDLE_FORM_STATE, form(NEW_PASSWORD))).resolves.toMatchObject({
      status: "error",
      code: "expired",
    });
    expect(mocks.hasRecoverySession).not.toHaveBeenCalled();
  });

  it("validates the confirmation before calling the Auth", async () => {
    const result = await updatePasswordAction(
      IDLE_FORM_STATE,
      form({ password: "uma frase longa", confirmPassword: "outra frase" }),
    );
    expect(result.status).toBe("error");
    expect(result.fieldErrors?.confirmPassword).toBe(AUTH_MESSAGES.passwordMismatch);
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });

  it("maps same_password to the field, an expired session to 'expired' and others to a message", async () => {
    mocks.updateUser.mockResolvedValue({ error: { code: "same_password", status: 422 } });
    await expect(updatePasswordAction(IDLE_FORM_STATE, form(NEW_PASSWORD))).resolves.toEqual({
      status: "error",
      attempt: 1,
      fieldErrors: { password: AUTH_ERROR_MESSAGES.samePassword },
      focus: "password",
    });
    mocks.updateUser.mockResolvedValue({ error: { code: "session_expired", status: 401 } });
    await expect(updatePasswordAction(IDLE_FORM_STATE, form(NEW_PASSWORD))).resolves.toMatchObject({
      code: "expired",
    });
    mocks.updateUser.mockResolvedValue({ error: { name: "AuthApiError", status: 503 } });
    await expect(updatePasswordAction(IDLE_FORM_STATE, form(NEW_PASSWORD))).resolves.toMatchObject({
      status: "error",
      message: AUTH_ERROR_MESSAGES.serviceUnavailable,
    });
    // Nenhuma das falhas encerra as outras sessões.
    expect(mocks.signOut).not.toHaveBeenCalled();
  });

  it("answers a network failure with the service message", async () => {
    mocks.updateUser.mockRejectedValue(new Error("fetch failed"));
    await expect(updatePasswordAction(IDLE_FORM_STATE, form(NEW_PASSWORD))).resolves.toMatchObject({
      status: "error",
      message: AUTH_ERROR_MESSAGES.serviceUnavailable,
    });
  });
});

describe("verifyMfaAction error paths", () => {
  it("refuses when there is no verified factor (without calling challengeAndVerify)", async () => {
    mocks.listFactors.mockResolvedValue({
      data: { totp: [{ id: "f1", status: "unverified" }] },
      error: null,
    });
    await expect(verifyMfaAction(IDLE_FORM_STATE, form({ code: "123456" }))).resolves.toEqual({
      status: "error",
      attempt: 1,
      message: AUTH_ERROR_MESSAGES.mfaInvalid,
    });
    expect(mocks.challengeAndVerify).not.toHaveBeenCalled();
  });

  it("maps a non-field MFA error and a network failure", async () => {
    mocks.listFactors.mockResolvedValue({
      data: { totp: [{ id: "f1", status: "verified" }] },
      error: null,
    });
    mocks.challengeAndVerify.mockResolvedValue({
      error: { code: "over_request_rate_limit", status: 429 },
    });
    await expect(verifyMfaAction(IDLE_FORM_STATE, form({ code: "123456" }))).resolves.toEqual({
      status: "error",
      attempt: 1,
      message: AUTH_ERROR_MESSAGES.rateLimitedShort,
      reset: ["code"],
    });
    mocks.listFactors.mockRejectedValue(new Error("fetch failed"));
    await expect(verifyMfaAction(IDLE_FORM_STATE, form({ code: "123456" }))).resolves.toEqual({
      status: "error",
      attempt: 1,
      message: AUTH_ERROR_MESSAGES.serviceUnavailable,
    });
  });

  it("validates the 6-digit code", async () => {
    const result = await verifyMfaAction(IDLE_FORM_STATE, form({ code: "12ab" }));
    expect(result.status).toBe("error");
    expect(result.fieldErrors?.code).toBe(AUTH_MESSAGES.totpInvalid);
    expect(mocks.listFactors).not.toHaveBeenCalled();
  });
});

describe("sign-in and sign-up network failures", () => {
  it("signIn answers a network failure without revealing anything and keeps the typed e-mail", async () => {
    mocks.createClient.mockRejectedValue(new Error("fetch failed"));
    await expect(
      signInAction(IDLE_FORM_STATE, form({ email: "ana@bitenglish.test", password: "uma senha" })),
    ).resolves.toEqual({
      status: "error",
      attempt: 1,
      message: AUTH_ERROR_MESSAGES.serviceUnavailable,
      values: { email: "ana@bitenglish.test" },
    });
  });

  it("signUp maps a password error to the field and a network failure to the service message", async () => {
    const SIGN_UP = {
      email: "ana@bitenglish.test",
      password: "uma frase bem longa",
      termsAccepted: "on",
      adultConfirmed: "on",
    };
    mocks.signUp.mockResolvedValue({
      data: {},
      error: { code: "weak_password", reasons: ["length"], status: 422 },
    });
    await expect(signUpAction(IDLE_FORM_STATE, form(SIGN_UP))).resolves.toEqual({
      status: "error",
      attempt: 1,
      fieldErrors: { password: AUTH_ERROR_MESSAGES.passwordTooShort },
      focus: "password",
      values: { email: "ana@bitenglish.test" },
    });
    mocks.signUp.mockRejectedValue(new Error("fetch failed"));
    await expect(signUpAction(IDLE_FORM_STATE, form(SIGN_UP))).resolves.toMatchObject({
      status: "error",
      message: AUTH_ERROR_MESSAGES.serviceUnavailable,
    });
  });

  it("signUp keeps a typed class code only when it is valid, else the focus hint", async () => {
    const base = {
      email: "ana@bitenglish.test",
      password: "uma frase bem longa",
      termsAccepted: "on",
      adultConfirmed: "on",
    };
    mocks.signUp.mockResolvedValue({ data: { session: { access_token: "t" } }, error: null });
    await expect(signUpAction(IDLE_FORM_STATE, form({ ...base, foco: "codigo" }))).rejects.toThrow(
      "NEXT_REDIRECT:/onboarding?foco=codigo",
    );
  });
});
