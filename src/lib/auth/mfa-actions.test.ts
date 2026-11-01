import { beforeEach, describe, expect, it, vi } from "vitest";

import { IDLE_FORM_STATE } from "@/lib/validation/form";

vi.mock("server-only", () => ({}));

const OWN_FACTOR = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const OTHER_FACTOR = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

const mocks = vi.hoisted(() => ({
  order: [] as string[],
  requireUser: vi.fn(),
  getMyProfile: vi.fn(),
  listFactors: vi.fn(),
  enroll: vi.fn(),
  unenroll: vi.fn(),
  challengeAndVerify: vi.fn(),
}));

vi.mock("@/lib/auth/dal", () => ({
  requireUser: async () => {
    mocks.order.push("requireUser");
    return mocks.requireUser();
  },
  getMyProfile: mocks.getMyProfile,
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => {
    mocks.order.push("createClient");
    return {
      auth: {
        mfa: {
          listFactors: mocks.listFactors,
          enroll: mocks.enroll,
          unenroll: mocks.unenroll,
          challengeAndVerify: mocks.challengeAndVerify,
        },
      },
    };
  },
}));

const { disableTotpAction, startTotpEnrollmentAction, verifyTotpEnrollmentAction } =
  await import("./mfa-actions");

function form(values: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

function factors(list: Array<{ id: string; status: string }>) {
  const all = list.map((factor) => ({ ...factor, factor_type: "totp" }));
  return { data: { all, totp: all.filter((factor) => factor.status === "verified") }, error: null };
}

beforeEach(() => {
  mocks.order.length = 0;
  mocks.requireUser.mockReset().mockResolvedValue({ id: "admin", email: "a@b.co", aal: "aal1" });
  mocks.getMyProfile.mockReset().mockResolvedValue({ role: "admin" });
  mocks.listFactors.mockReset().mockResolvedValue(factors([]));
  mocks.enroll.mockReset().mockResolvedValue({
    data: {
      id: OWN_FACTOR,
      type: "totp",
      totp: {
        qr_code: "data:image/svg+xml;utf-8,<svg/>",
        secret: "JBSWY3DPEHPK3PXP",
        uri: "otpauth://",
      },
    },
    error: null,
  });
  mocks.unenroll.mockReset().mockResolvedValue({ data: {}, error: null });
  mocks.challengeAndVerify.mockReset().mockResolvedValue({ data: {}, error: null });
});

describe("startTotpEnrollmentAction", () => {
  it("checks the session first and refuses students", async () => {
    mocks.getMyProfile.mockResolvedValue({ role: "student" });
    await expect(startTotpEnrollmentAction()).resolves.toMatchObject({ ok: false });
    expect(mocks.order[0]).toBe("requireUser");
    expect(mocks.enroll).not.toHaveBeenCalled();
  });

  it("removes the user's own unverified TOTP factors before enrolling", async () => {
    mocks.listFactors.mockResolvedValue(factors([{ id: OTHER_FACTOR, status: "unverified" }]));
    await expect(startTotpEnrollmentAction()).resolves.toEqual({
      ok: true,
      factorId: OWN_FACTOR,
      qrCode: "data:image/svg+xml;utf-8,<svg/>",
      secret: "JBSWY3DPEHPK3PXP",
    });
    expect(mocks.unenroll).toHaveBeenCalledWith({ factorId: OTHER_FACTOR });
    expect(mocks.enroll).toHaveBeenCalledWith(expect.objectContaining({ factorType: "totp" }));
  });

  it("does not enroll a second factor when one is already verified", async () => {
    mocks.listFactors.mockResolvedValue(factors([{ id: OWN_FACTOR, status: "verified" }]));
    await expect(startTotpEnrollmentAction()).resolves.toMatchObject({
      ok: false,
      alreadyActive: true,
    });
    expect(mocks.enroll).not.toHaveBeenCalled();
  });
});

describe("verifyTotpEnrollmentAction", () => {
  it("only verifies a factor that belongs to the user", async () => {
    mocks.listFactors.mockResolvedValue(factors([{ id: OWN_FACTOR, status: "unverified" }]));
    const result = await verifyTotpEnrollmentAction(
      IDLE_FORM_STATE,
      form({ factorId: OTHER_FACTOR, code: "123456" }),
    );
    expect(result.status).toBe("error");
    expect(mocks.challengeAndVerify).not.toHaveBeenCalled();
  });

  it("returns a safe destination after aal2 (default: Configurações)", async () => {
    mocks.listFactors.mockResolvedValue(factors([{ id: OWN_FACTOR, status: "unverified" }]));
    await expect(
      verifyTotpEnrollmentAction(
        IDLE_FORM_STATE,
        form({ factorId: OWN_FACTOR, code: "123456", voltar: "/admin" }),
      ),
    ).resolves.toMatchObject({ status: "success", redirectTo: "/admin" });
    await expect(
      verifyTotpEnrollmentAction(
        IDLE_FORM_STATE,
        form({ factorId: OWN_FACTOR, code: "123456", voltar: "https://evil.example" }),
      ),
    ).resolves.toMatchObject({ status: "success", redirectTo: "/perfil/configuracoes" });
    expect(mocks.challengeAndVerify).toHaveBeenCalledWith({ factorId: OWN_FACTOR, code: "123456" });
  });

  it("refuses extra keys and bad codes", async () => {
    const extra = await verifyTotpEnrollmentAction(
      IDLE_FORM_STATE,
      form({ factorId: OWN_FACTOR, code: "123456", userId: "x" }),
    );
    expect(extra.status).toBe("error");
    const bad = await verifyTotpEnrollmentAction(
      IDLE_FORM_STATE,
      form({ factorId: OWN_FACTOR, code: "12" }),
    );
    expect(bad.fieldErrors?.code).toBe("O código tem 6 números.");
    expect(mocks.challengeAndVerify).not.toHaveBeenCalled();
  });
});

describe("disableTotpAction", () => {
  it("checks the code with the user's own verified factor, then unenrolls", async () => {
    mocks.listFactors.mockResolvedValue(factors([{ id: OWN_FACTOR, status: "verified" }]));
    await expect(disableTotpAction({ factorId: OWN_FACTOR, code: "123456" })).resolves.toEqual({
      ok: true,
    });
    expect(mocks.order[0]).toBe("requireUser");
    expect(mocks.challengeAndVerify).toHaveBeenCalledWith({ factorId: OWN_FACTOR, code: "123456" });
    expect(mocks.unenroll).toHaveBeenCalledWith({ factorId: OWN_FACTOR });
  });

  it("never unenrolls another user's factor or with a wrong code", async () => {
    mocks.listFactors.mockResolvedValue(factors([{ id: OWN_FACTOR, status: "verified" }]));
    await expect(
      disableTotpAction({ factorId: OTHER_FACTOR, code: "123456" }),
    ).resolves.toMatchObject({
      ok: false,
    });
    mocks.challengeAndVerify.mockResolvedValue({
      data: null,
      error: { code: "mfa_verification_failed", status: 422 },
    });
    await expect(disableTotpAction({ factorId: OWN_FACTOR, code: "000000" })).resolves.toEqual({
      ok: false,
      message: "Código incorreto ou expirado. Confira o app e tente de novo.",
      field: "code",
    });
    await expect(
      disableTotpAction({ factorId: OWN_FACTOR, code: "123456", extra: true }),
    ).resolves.toMatchObject({ ok: false });
    expect(mocks.unenroll).not.toHaveBeenCalled();
  });
});
