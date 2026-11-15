import { beforeEach, describe, expect, it, vi } from "vitest";

import { GENERIC_ERROR_MESSAGE } from "@/lib/errors";
import {
  createSupabaseFake,
  findQueries,
  opsOf,
  p0001,
  type FakeResponse,
} from "@/lib/testing/supabase-fake";

import { CHAT_REPORT_TEXT, PERSONAL_DATA_PREFIX } from "./report-reasons";

vi.mock("server-only", () => ({}));

const ME = "11111111-1111-4111-8111-111111111111";
const ANA = "22222222-2222-4222-8222-222222222222";
const ROOM = "66666666-6666-4666-8666-666666666666";
const MESSAGE = "99999999-9999-4999-8999-999999999999";

const fake = createSupabaseFake();
const mocks = vi.hoisted(() => ({
  order: [] as string[],
  requireUser: vi.fn(),
  handleAccountBanned: vi.fn(async () => {
    throw new Error("NEXT_REDIRECT:/conta-bloqueada");
  }),
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
  createClient: vi.fn(),
}));

vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("@/lib/auth/dal", () => ({
  requireUser: async () => {
    mocks.order.push("requireUser");
    return mocks.requireUser();
  },
  getSessionUser: async () => mocks.requireUser(),
}));
vi.mock("@/lib/auth/banned", async () => {
  const actual = await vi.importActual<typeof import("@/lib/auth/banned")>("@/lib/auth/banned");
  return {
    isAccountBanned: actual.isAccountBanned,
    handleAccountBanned: mocks.handleAccountBanned,
  };
});
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));

const actions = await import("./actions");

beforeEach(() => {
  fake.reset();
  mocks.order.length = 0;
  mocks.requireUser.mockReset().mockResolvedValue({ id: ME, email: null, aal: "aal1" });
  mocks.handleAccountBanned.mockClear();
  mocks.redirect.mockClear();
  mocks.createClient.mockReset().mockImplementation(async () => {
    mocks.order.push("createClient");
    return fake.client;
  });
});

describe("startDirectMessageAction", () => {
  function rpcError(response: FakeResponse) {
    fake.onRpc(() => response);
  }

  it("checks the session before validating or touching the database", async () => {
    mocks.requireUser.mockRejectedValue(new Error("NEXT_REDIRECT:/entrar"));
    await expect(actions.startDirectMessageAction({ personId: ANA })).rejects.toThrow(
      "NEXT_REDIRECT:/entrar",
    );
    expect(mocks.order).toEqual(["requireUser"]);
  });

  it("refuses invalid input and extra keys without calling the RPC", async () => {
    for (const input of [{ personId: "ana" }, { personId: ANA, roomId: ROOM }, ANA, null]) {
      await expect(actions.startDirectMessageAction(input)).resolves.toEqual({
        ok: false,
        message: GENERIC_ERROR_MESSAGE,
      });
    }
    expect(fake.rpcCalls).toHaveLength(0);
  });

  it("opens (or reuses) the DM and redirects to it", async () => {
    fake.onRpc(() => ({ data: ROOM }));
    await expect(actions.startDirectMessageAction({ personId: ANA })).rejects.toThrow(
      `NEXT_REDIRECT:/chat/dm/${ROOM}`,
    );
    expect(fake.rpcCalls).toEqual([{ name: "get_or_create_direct_room", args: { p_other: ANA } }]);
  });

  it.each([
    ["DM_UNAVAILABLE", "Não é possível conversar com esta pessoa."],
    ["DM_DAILY_LIMIT", "Você já iniciou muitas conversas hoje. Tente amanhã."],
    ["DM_SELF", "Você não pode conversar com você mesmo."],
    ["INVALID_ARGUMENT", "Algo deu errado com o pedido. Tente de novo."],
  ])("translates %s (never the raw message)", async (code, message) => {
    rpcError({ error: p0001(code) });
    await expect(actions.startDirectMessageAction({ personId: ANA })).resolves.toEqual({
      ok: false,
      message,
    });
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it("shows the suspension end date (Brasília) for CHAT_SUSPENDED, reading my own profile", async () => {
    rpcError({ error: p0001("CHAT_SUSPENDED") });
    fake.onQuery(() => ({ data: { suspended_until: "2026-11-03T18:30:00Z" } }));
    await expect(actions.startDirectMessageAction({ personId: ANA })).resolves.toEqual({
      ok: false,
      message: "Seu chat está suspenso até 03/11, 15:30.",
    });
    expect(opsOf(findQueries(fake, "profiles")[0])).toEqual([
      "select(suspended_until)",
      `eq(id,${ME})`,
      "maybeSingle()",
    ]);
  });

  it("falls back to the generic suspension text without a date", async () => {
    rpcError({ error: p0001("CHAT_SUSPENDED") });
    fake.onQuery(() => ({ data: null }));
    await expect(actions.startDirectMessageAction({ personId: ANA })).resolves.toEqual({
      ok: false,
      message: "Seu chat está suspenso no momento.",
    });
  });

  it("sends a banned account to /conta-bloqueada", async () => {
    rpcError({ error: p0001("ACCOUNT_BANNED") });
    await expect(actions.startDirectMessageAction({ personId: ANA })).rejects.toThrow(
      "NEXT_REDIRECT:/conta-bloqueada",
    );
    expect(mocks.handleAccountBanned).toHaveBeenCalledTimes(1);
  });

  it("returns the generic error for a network failure or an unexpected RPC result", async () => {
    fake.onRpc(() => {
      throw new Error("fetch failed");
    });
    await expect(actions.startDirectMessageAction({ personId: ANA })).resolves.toEqual({
      ok: false,
      message: GENERIC_ERROR_MESSAGE,
    });
    fake.onRpc(() => ({ data: { id: ROOM } }));
    await expect(actions.startDirectMessageAction({ personId: ANA })).resolves.toEqual({
      ok: false,
      message: GENERIC_ERROR_MESSAGE,
    });
  });
});

describe("reportChatAction", () => {
  it("reports a message with the DB reason and trimmed details", async () => {
    await expect(
      actions.reportChatAction({
        target: "message",
        targetId: MESSAGE,
        reason: "offense",
        details: "  xingou a turma  ",
      }),
    ).resolves.toEqual({ ok: true });
    expect(fake.rpcCalls).toEqual([
      {
        name: "report_message",
        args: { p_message_id: MESSAGE, p_reason: "harassment", p_details: "xingou a turma" },
      },
    ]);
  });

  it("reports a person without p_details when there are none", async () => {
    await expect(
      actions.reportChatAction({ target: "user", targetId: ANA, reason: "spam" }),
    ).resolves.toEqual({ ok: true });
    expect(fake.rpcCalls).toEqual([
      { name: "report_user", args: { p_user_id: ANA, p_reason: "spam" } },
    ]);
  });

  it("maps 'dados pessoais' to other with the prefix", async () => {
    await actions.reportChatAction({
      target: "message",
      targetId: MESSAGE,
      reason: "personal_data",
      details: "",
    });
    expect(fake.rpcCalls[0]?.args).toEqual({
      p_message_id: MESSAGE,
      p_reason: "other",
      p_details: PERSONAL_DATA_PREFIX.trim(),
    });
  });

  it("validates reason, size (300) and extra keys before calling the database", async () => {
    await expect(
      actions.reportChatAction({ target: "message", targetId: MESSAGE, reason: "" }),
    ).resolves.toEqual({ ok: false, reason: "error", message: CHAT_REPORT_TEXT.reasonRequired });
    await expect(
      actions.reportChatAction({
        target: "message",
        targetId: MESSAGE,
        reason: "other",
        details: "x".repeat(301),
      }),
    ).resolves.toEqual({ ok: false, reason: "error", message: CHAT_REPORT_TEXT.detailsTooLong });
    await expect(
      actions.reportChatAction({
        target: "message",
        targetId: MESSAGE,
        reason: "other",
        details: "x".repeat(300),
        reporterId: ME,
      }),
    ).resolves.toMatchObject({ ok: false, reason: "error" });
    await expect(
      actions.reportChatAction({ target: "room", targetId: ROOM, reason: "spam" }),
    ).resolves.toMatchObject({ ok: false, reason: "error" });
    expect(fake.rpcCalls).toHaveLength(0);
  });

  it("answers ALREADY_REPORTED with the target-specific duplicate text", async () => {
    fake.onRpc(() => ({ error: p0001("ALREADY_REPORTED") }));
    await expect(
      actions.reportChatAction({ target: "message", targetId: MESSAGE, reason: "spam" }),
    ).resolves.toEqual({
      ok: false,
      reason: "duplicate",
      message: CHAT_REPORT_TEXT.duplicateMessage,
    });
    await expect(
      actions.reportChatAction({ target: "user", targetId: ANA, reason: "spam" }),
    ).resolves.toEqual({ ok: false, reason: "duplicate", message: CHAT_REPORT_TEXT.duplicateUser });
  });

  it("translates REPORT_RATE_LIMITED and NOT_FOUND; network failure has its own text", async () => {
    fake.onRpc(() => ({ error: p0001("REPORT_RATE_LIMITED") }));
    await expect(
      actions.reportChatAction({ target: "user", targetId: ANA, reason: "scam" }),
    ).resolves.toEqual({
      ok: false,
      reason: "error",
      message: "Você já enviou muitas denúncias. Tente mais tarde.",
    });
    fake.onRpc(() => ({ error: p0001("NOT_FOUND") }));
    await expect(
      actions.reportChatAction({ target: "user", targetId: ANA, reason: "scam" }),
    ).resolves.toEqual({
      ok: false,
      reason: "error",
      message: "Não encontramos o que você procurou.",
    });
    fake.onRpc(() => {
      throw new Error("offline");
    });
    await expect(
      actions.reportChatAction({ target: "user", targetId: ANA, reason: "scam" }),
    ).resolves.toEqual({ ok: false, reason: "error", message: CHAT_REPORT_TEXT.network });
  });

  it("redirects a banned account", async () => {
    fake.onRpc(() => ({ error: p0001("ACCOUNT_BANNED") }));
    await expect(
      actions.reportChatAction({ target: "user", targetId: ANA, reason: "scam" }),
    ).rejects.toThrow("NEXT_REDIRECT:/conta-bloqueada");
  });
});

describe("blockPersonAction / unblockPersonAction", () => {
  it("inserts the block with blocker_id = me (never from the input)", async () => {
    await expect(actions.blockPersonAction({ personId: ANA })).resolves.toEqual({ ok: true });
    const [query] = findQueries(fake, "blocks");
    expect(query?.ops).toEqual([{ method: "insert", args: [{ blocker_id: ME, blocked_id: ANA }] }]);
  });

  it("treats 'already blocked' (23505) as success and translates other errors", async () => {
    fake.onQuery(() => ({ error: { code: "23505", message: "duplicate key" } }));
    await expect(actions.blockPersonAction({ personId: ANA })).resolves.toEqual({ ok: true });
    fake.onQuery(() => ({ error: { code: "42501", message: "rls" } }));
    await expect(actions.blockPersonAction({ personId: ANA })).resolves.toEqual({
      ok: false,
      message: "Você não tem permissão para isso.",
    });
    fake.onQuery(() => {
      throw new Error("offline");
    });
    await expect(actions.blockPersonAction({ personId: ANA })).resolves.toEqual({
      ok: false,
      message: GENERIC_ERROR_MESSAGE,
    });
  });

  it("refuses to block myself or invalid input", async () => {
    await expect(actions.blockPersonAction({ personId: ME })).resolves.toEqual({
      ok: false,
      message: GENERIC_ERROR_MESSAGE,
    });
    await expect(actions.blockPersonAction({ personId: "x" })).resolves.toMatchObject({
      ok: false,
    });
    expect(fake.queries).toHaveLength(0);
  });

  it("unblocks only my own row", async () => {
    await expect(actions.unblockPersonAction({ personId: ANA })).resolves.toEqual({ ok: true });
    expect(opsOf(findQueries(fake, "blocks")[0])).toEqual([
      "delete()",
      `eq(blocker_id,${ME})`,
      `eq(blocked_id,${ANA})`,
    ]);
  });

  it("unblock: invalid input, DB error and network failure", async () => {
    await expect(actions.unblockPersonAction({ personId: ANA, extra: 1 })).resolves.toEqual({
      ok: false,
      message: GENERIC_ERROR_MESSAGE,
    });
    expect(fake.queries).toHaveLength(0);
    fake.onQuery(() => ({ error: { code: "42501", message: "rls" } }));
    await expect(actions.unblockPersonAction({ personId: ANA })).resolves.toEqual({
      ok: false,
      message: "Você não tem permissão para isso.",
    });
    fake.onQuery(() => {
      throw new Error("offline");
    });
    await expect(actions.unblockPersonAction({ personId: ANA })).resolves.toEqual({
      ok: false,
      message: GENERIC_ERROR_MESSAGE,
    });
  });
});
