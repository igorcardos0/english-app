import { beforeEach, describe, expect, it, vi } from "vitest";

import { TERMS_VERSION } from "@/lib/legal/types";
import { AUTH_MESSAGES } from "@/lib/validation/auth";
import { IDLE_FORM_STATE } from "@/lib/validation/form";

import { AUTH_ERROR_MESSAGES } from "./auth-errors";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  order: [] as string[],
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
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));

vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("@/lib/env", () => ({
  getPublicEnv: () => ({ NEXT_PUBLIC_SITE_URL: "http://localhost:3000" }),
}));
vi.mock("@/lib/auth/dal", () => ({
  requireUser: async () => {
    mocks.order.push("requireUser");
    return mocks.requireUser();
  },
  getSessionUser: mocks.getSessionUser,
}));
vi.mock("@/lib/account/recovery-session", () => ({ hasRecoverySession: mocks.hasRecoverySession }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => {
    mocks.order.push("createClient");
    return {
      auth: {
        signUp: mocks.signUp,
        signInWithPassword: mocks.signInWithPassword,
        resetPasswordForEmail: mocks.resetPasswordForEmail,
        updateUser: mocks.updateUser,
        signOut: mocks.signOut,
        mfa: { listFactors: mocks.listFactors, challengeAndVerify: mocks.challengeAndVerify },
      },
    };
  },
}));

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

function form(values: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

const SIGN_UP = {
  email: "Ana@BitEnglish.test",
  password: "uma frase bem longa",
  termsAccepted: "on",
  adultConfirmed: "on",
};

beforeEach(() => {
  mocks.order.length = 0;
  for (const fn of [
    mocks.requireUser,
    mocks.getSessionUser,
    mocks.hasRecoverySession,
    mocks.signUp,
    mocks.signInWithPassword,
    mocks.listFactors,
    mocks.challengeAndVerify,
    mocks.resetPasswordForEmail,
    mocks.updateUser,
    mocks.signOut,
  ]) {
    fn.mockReset();
  }
  mocks.redirect.mockClear();
  mocks.requireUser.mockResolvedValue(USER);
  mocks.getSessionUser.mockResolvedValue(USER);
  mocks.signUp.mockResolvedValue({ data: { session: { access_token: "t" } }, error: null });
  mocks.signInWithPassword.mockResolvedValue({ data: { user: { id: USER.id } }, error: null });
  mocks.listFactors.mockResolvedValue({ data: { all: [], totp: [] }, error: null });
});

describe("signUpAction (modelo.md §15, SR-FE-29)", () => {
  it("sends terms_version and adult_confirmed: true (boolean) and goes to onboarding", async () => {
    await expect(signUpAction(IDLE_FORM_STATE, form(SIGN_UP))).rejects.toThrow(
      "NEXT_REDIRECT:/onboarding",
    );
    expect(mocks.signUp).toHaveBeenCalledTimes(1);
    const [payload] = mocks.signUp.mock.calls[0] as [
      {
        email: string;
        options: { emailRedirectTo: string; data: Record<string, unknown> };
      },
    ];
    expect(payload.email).toBe("ana@bitenglish.test");
    expect(payload.options.data).toStrictEqual({
      terms_version: TERMS_VERSION,
      adult_confirmed: true,
    });
    expect(typeof payload.options.data.adult_confirmed).toBe("boolean");
    expect(payload.options.emailRedirectTo).toBe("http://localhost:3000/auth/callback");
  });

  it("refuses without the boxes, without calling the Auth", async () => {
    const withoutTerms = { email: SIGN_UP.email, password: SIGN_UP.password, adultConfirmed: "on" };
    const result = await signUpAction(IDLE_FORM_STATE, form(withoutTerms));
    expect(result).toMatchObject({
      status: "error",
      fieldErrors: { termsAccepted: AUTH_MESSAGES.termsRequired },
    });
    const withoutAdult = { email: SIGN_UP.email, password: SIGN_UP.password, termsAccepted: "on" };
    const second = await signUpAction(result, form(withoutAdult));
    expect(second.fieldErrors?.adultConfirmed).toBe(AUTH_MESSAGES.adultRequired);
    expect(second.attempt).toBe(2);
    expect(mocks.signUp).not.toHaveBeenCalled();
  });

  it("refuses extra keys and common passwords", async () => {
    const extra = await signUpAction(IDLE_FORM_STATE, form({ ...SIGN_UP, role: "admin" }));
    expect(extra.status).toBe("error");
    const weak = await signUpAction(IDLE_FORM_STATE, form({ ...SIGN_UP, password: "12345678" }));
    expect(weak.fieldErrors?.password).toBe(AUTH_MESSAGES.passwordCommon);
    expect(mocks.signUp).not.toHaveBeenCalled();
  });

  it("keeps the class code for step 4 of the onboarding", async () => {
    await expect(
      signUpAction(IDLE_FORM_STATE, form({ ...SIGN_UP, codigo: "raio7k2" })),
    ).rejects.toThrow("NEXT_REDIRECT:/onboarding?codigo=RAIO-7K2");
    await expect(
      signUpAction(IDLE_FORM_STATE, form({ ...SIGN_UP, foco: "codigo" })),
    ).rejects.toThrow("NEXT_REDIRECT:/onboarding?foco=codigo");
    await expect(
      signUpAction(IDLE_FORM_STATE, form({ ...SIGN_UP, codigo: "<script>" })),
    ).rejects.toThrow(/NEXT_REDIRECT:\/onboarding$/);
  });

  it("shows a neutral message for an existing e-mail (no enumeration in the text)", async () => {
    mocks.signUp.mockResolvedValue({
      data: { session: null, user: null },
      error: { code: "user_already_exists", status: 422, message: "User already registered" },
    });
    const result = await signUpAction(IDLE_FORM_STATE, form(SIGN_UP));
    expect(result).toMatchObject({ status: "error", message: AUTH_ERROR_MESSAGES.signUpRefused });
    expect(result.message).not.toContain("registered");
    expect(result.values).toEqual({ email: SIGN_UP.email });
  });

  it("maps TERMS_NOT_ACCEPTED from the trigger", async () => {
    mocks.signUp.mockResolvedValue({
      data: { session: null },
      error: { name: "AuthRetryableFetchError", status: 500, message: "TERMS_NOT_ACCEPTED" },
    });
    const result = await signUpAction(IDLE_FORM_STATE, form(SIGN_UP));
    expect(result.message).toBe(AUTH_ERROR_MESSAGES.termsNotAccepted);
  });

  it("goes to /verificar-email when the Auth returns no session", async () => {
    mocks.signUp.mockResolvedValue({ data: { session: null, user: {} }, error: null });
    await expect(signUpAction(IDLE_FORM_STATE, form(SIGN_UP))).rejects.toThrow(
      "NEXT_REDIRECT:/verificar-email",
    );
  });
});

describe("signInAction", () => {
  it("redirects to a safe destination only", async () => {
    await expect(
      signInAction(
        IDLE_FORM_STATE,
        form({ email: "ana@bitenglish.test", password: "x", voltar: "//evil.example" }),
      ),
    ).rejects.toThrow("NEXT_REDIRECT:/inicio");
    await expect(
      signInAction(
        IDLE_FORM_STATE,
        form({ email: "ana@bitenglish.test", password: "x", voltar: "/estudar" }),
      ),
    ).rejects.toThrow("NEXT_REDIRECT:/estudar");
  });

  it("sends admins with a verified TOTP to the challenge", async () => {
    mocks.listFactors.mockResolvedValue({
      data: { all: [], totp: [{ id: "f1", status: "verified" }] },
      error: null,
    });
    await expect(
      signInAction(
        IDLE_FORM_STATE,
        form({ email: "admin@bitenglish.test", password: "x", voltar: "/admin" }),
      ),
    ).rejects.toThrow("NEXT_REDIRECT:/entrar/verificacao?voltar=%2Fadmin");
  });

  it("answers wrong credentials with the neutral text and clears the password", async () => {
    mocks.signInWithPassword.mockResolvedValue({
      data: { user: null },
      error: { code: "invalid_credentials", status: 400, message: "Invalid login credentials" },
    });
    const result = await signInAction(
      IDLE_FORM_STATE,
      form({ email: "ana@bitenglish.test", password: "errada" }),
    );
    expect(result).toMatchObject({
      status: "error",
      message: AUTH_ERROR_MESSAGES.invalidCredentials,
      focus: "password",
      reset: ["password"],
    });
    expect(JSON.stringify(result)).not.toContain("errada");
  });

  it("validates before calling the Auth", async () => {
    const result = await signInAction(IDLE_FORM_STATE, form({ email: "", password: "" }));
    expect(result.fieldErrors).toEqual({
      email: AUTH_MESSAGES.emailRequired,
      password: AUTH_MESSAGES.passwordRequired,
    });
    expect(mocks.signInWithPassword).not.toHaveBeenCalled();
  });
});

describe("verifyMfaAction", () => {
  it("checks the session before anything else", async () => {
    mocks.requireUser.mockRejectedValue(new Error("NEXT_REDIRECT:/entrar"));
    await expect(verifyMfaAction(IDLE_FORM_STATE, form({ code: "123456" }))).rejects.toThrow(
      "NEXT_REDIRECT:/entrar",
    );
    expect(mocks.order).toEqual(["requireUser"]);
    expect(mocks.challengeAndVerify).not.toHaveBeenCalled();
  });

  it("verifies the user's own verified factor and redirects safely", async () => {
    mocks.listFactors.mockResolvedValue({
      data: { all: [], totp: [{ id: "f1", status: "verified" }] },
      error: null,
    });
    mocks.challengeAndVerify.mockResolvedValue({ data: {}, error: null });
    await expect(
      verifyMfaAction(IDLE_FORM_STATE, form({ code: "123 456", voltar: "/admin" })),
    ).rejects.toThrow("NEXT_REDIRECT:/admin");
    expect(mocks.challengeAndVerify).toHaveBeenCalledWith({ factorId: "f1", code: "123456" });
  });

  it("returns a field error for a wrong code", async () => {
    mocks.listFactors.mockResolvedValue({
      data: { all: [], totp: [{ id: "f1", status: "verified" }] },
      error: null,
    });
    mocks.challengeAndVerify.mockResolvedValue({
      data: null,
      error: { code: "mfa_verification_failed", status: 422 },
    });
    const result = await verifyMfaAction(IDLE_FORM_STATE, form({ code: "000000" }));
    expect(result.fieldErrors?.code).toBe(AUTH_ERROR_MESSAGES.mfaInvalid);
  });

  it("refuses extra keys", async () => {
    const result = await verifyMfaAction(
      IDLE_FORM_STATE,
      form({ code: "123456", factorId: "someone-else" }),
    );
    expect(result.status).toBe("error");
    expect(mocks.challengeAndVerify).not.toHaveBeenCalled();
  });
});

describe("requestPasswordResetAction", () => {
  it("is off while there is no own SMTP (honest message, no Auth call)", async () => {
    const result = await requestPasswordResetAction(
      IDLE_FORM_STATE,
      form({ email: "ana@bitenglish.test" }),
    );
    expect(result.message).toBe(
      "A recuperação de senha por e-mail ainda não está disponível. Fale com o administrador.",
    );
    expect(mocks.resetPasswordForEmail).not.toHaveBeenCalled();
  });
});

describe("updatePasswordAction (SR-FE-13)", () => {
  it("only works in a recovery session", async () => {
    mocks.hasRecoverySession.mockResolvedValue(false);
    const result = await updatePasswordAction(
      IDLE_FORM_STATE,
      form({ password: "uma frase longa", confirmPassword: "uma frase longa" }),
    );
    expect(result.code).toBe("expired");
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });

  it("updates the password and signs out the other sessions", async () => {
    mocks.hasRecoverySession.mockResolvedValue(true);
    mocks.updateUser.mockResolvedValue({ data: {}, error: null });
    mocks.signOut.mockResolvedValue({ error: null });
    const result = await updatePasswordAction(
      IDLE_FORM_STATE,
      form({ password: "uma frase longa", confirmPassword: "uma frase longa" }),
    );
    expect(result.status).toBe("success");
    expect(mocks.updateUser).toHaveBeenCalledWith({ password: "uma frase longa" });
    expect(mocks.signOut).toHaveBeenCalledWith({ scope: "others" });
  });
});
