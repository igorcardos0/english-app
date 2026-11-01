import { describe, expect, it } from "vitest";

import { GENERIC_ERROR_MESSAGE } from "@/lib/errors";

import {
  AUTH_ERROR_MESSAGES,
  isRateLimitError,
  isTermsNotAccepted,
  translateAuthError,
} from "./auth-errors";

const RAW = "User already registered (internal detail: auth.users)";

describe("translateAuthError (SR-FE-10, SR-FE-27)", () => {
  it("keeps login failures neutral whatever the reason", () => {
    for (const code of [
      "invalid_credentials",
      "email_not_confirmed",
      "user_not_found",
      "user_banned",
    ]) {
      expect(translateAuthError({ code, status: 400, message: RAW }, "signIn")).toEqual({
        message: AUTH_ERROR_MESSAGES.invalidCredentials,
      });
    }
    expect(AUTH_ERROR_MESSAGES.invalidCredentials).toContain("E-mail ou senha inválidos");
    // GoTrue antigo sem código
    expect(translateAuthError({ status: 400, message: RAW }, "signIn").message).toBe(
      AUTH_ERROR_MESSAGES.invalidCredentials,
    );
  });

  it("never says that an e-mail already has an account", () => {
    for (const code of ["user_already_exists", "email_exists"]) {
      const { message } = translateAuthError({ code, status: 422, message: RAW }, "signUp");
      expect(message).toBe(AUTH_ERROR_MESSAGES.signUpRefused);
      expect(message).not.toMatch(/cadastrad|existe/i);
    }
  });

  it("maps TERMS_NOT_ACCEPTED (GoTrue 500 from the trigger)", () => {
    const error = { name: "AuthRetryableFetchError", status: 500, message: "TERMS_NOT_ACCEPTED" };
    expect(isTermsNotAccepted(error)).toBe(true);
    expect(translateAuthError(error, "signUp").message).toBe(AUTH_ERROR_MESSAGES.termsNotAccepted);
  });

  it("tells weak password reasons apart", () => {
    expect(
      translateAuthError({ code: "weak_password", status: 422, reasons: ["length"] }, "signUp"),
    ).toEqual({ message: AUTH_ERROR_MESSAGES.passwordTooShort, field: "password" });
    expect(
      translateAuthError({ code: "weak_password", status: 422, reasons: ["pwned"] }, "signUp"),
    ).toEqual({ message: AUTH_ERROR_MESSAGES.passwordCommon, field: "password" });
  });

  it("maps rate limits per context", () => {
    expect(isRateLimitError({ status: 429 })).toBe(true);
    expect(isRateLimitError({ code: "over_email_send_rate_limit" })).toBe(true);
    expect(isRateLimitError({ code: "invalid_credentials" })).toBe(false);
    expect(translateAuthError({ code: "over_request_rate_limit" }, "signIn").message).toBe(
      AUTH_ERROR_MESSAGES.rateLimited,
    );
    expect(translateAuthError({ status: 429 }, "passwordReset").message).toBe(
      AUTH_ERROR_MESSAGES.tooManyRequests,
    );
    expect(translateAuthError({ status: 429 }, "mfa").message).toBe(
      AUTH_ERROR_MESSAGES.rateLimitedShort,
    );
    expect(
      translateAuthError({ code: "over_email_send_rate_limit" }, "passwordReset").message,
    ).toBe(AUTH_ERROR_MESSAGES.tooManyRequests);
  });

  it("maps field-level errors", () => {
    expect(translateAuthError({ code: "email_address_invalid" }, "signUp")).toEqual({
      message: AUTH_ERROR_MESSAGES.emailInvalid,
      field: "email",
    });
    expect(translateAuthError({ code: "same_password" }, "updatePassword")).toEqual({
      message: AUTH_ERROR_MESSAGES.samePassword,
      field: "password",
    });
    for (const code of ["mfa_verification_failed", "mfa_challenge_expired"]) {
      expect(translateAuthError({ code }, "mfa")).toEqual({
        message: AUTH_ERROR_MESSAGES.mfaInvalid,
        field: "code",
      });
    }
    expect(translateAuthError({ code: "invalid_credentials" }, "reauthenticate")).toEqual({
      message: AUTH_ERROR_MESSAGES.wrongPassword,
      field: "password",
    });
  });

  it("flags expired sessions", () => {
    expect(translateAuthError({ code: "session_not_found" }, "updatePassword")).toEqual({
      message: AUTH_ERROR_MESSAGES.sessionExpired,
      sessionExpired: true,
    });
    expect(translateAuthError({ name: "AuthSessionMissingError" }, "mfa").sessionExpired).toBe(
      true,
    );
  });

  it("maps network/5xx failures and unknown errors without the raw text", () => {
    expect(
      translateAuthError({ name: "AuthRetryableFetchError", status: 0 }, "signIn").message,
    ).toBe(AUTH_ERROR_MESSAGES.serviceUnavailable);
    expect(translateAuthError({ status: 503, message: RAW }, "signUp").message).toBe(
      AUTH_ERROR_MESSAGES.serviceUnavailable,
    );
    const unknown = translateAuthError(
      { code: "something_new", status: 418, message: RAW },
      "signUp",
    );
    expect(unknown.message).toBe(GENERIC_ERROR_MESSAGE);
    expect(translateAuthError(null, "signIn").message).toBe(GENERIC_ERROR_MESSAGE);
    expect(JSON.stringify(unknown)).not.toContain("internal");
  });
});
