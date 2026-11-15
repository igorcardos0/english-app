import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  createSupabaseFake,
  findQueries,
  hasOp,
  opValue,
  opsOf,
  type FakeQuery,
  type FakeResponse,
} from "@/lib/testing/supabase-fake";

vi.mock("server-only", () => ({}));

const fake = createSupabaseFake();
const mocks = vi.hoisted(() => ({ createClient: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));

const { getReportDetail, listReportGroups, listXpAnomalies, reportGroupKey } =
  await import("./moderation");

const ANA = "aaaaaaaa-0000-4000-8000-000000000001";
const BRUNO = "bbbbbbbb-0000-4000-8000-000000000002";
const ADMIN = "cccccccc-0000-4000-8000-000000000003";
const M1 = "dddddddd-0000-4000-8000-000000000004";
const ROOM = "eeeeeeee-0000-4000-8000-000000000005";
const CLASS_ID = "ffffffff-0000-4000-8000-000000000006";
const GENERAL = "12121212-0000-4000-8000-000000000007";

type Report = {
  id: string;
  reason: string;
  details: string | null;
  message_id: string | null;
  reported_user_id: string | null;
  message_snapshot: string | null;
  status: "open" | "resolved" | "dismissed";
  created_at: string;
  resolved_at: string | null;
  resolved_by: string | null;
  resolution_note: string | null;
};

function report(id: string, overrides: Partial<Report>): Report {
  return {
    id,
    reason: "harassment",
    details: null,
    message_id: M1,
    reported_user_id: ANA,
    message_snapshot: "you are dumb",
    status: "open",
    created_at: "2026-11-01T10:00:00Z",
    resolved_at: null,
    resolved_by: null,
    resolution_note: null,
    ...overrides,
  };
}

const PROFILES = [
  { id: ANA, display_name: "Ana", avatar_key: "avatar-01", role: "student" },
  { id: BRUNO, display_name: "Bruno", avatar_key: "avatar-02", role: "student" },
  { id: ADMIN, display_name: "Admin Zé", avatar_key: "avatar-03", role: "admin" },
];

function profilesIn(query: FakeQuery): FakeResponse {
  const ids = (opValue(query, "in", "id") as string[] | undefined) ?? [];
  return { data: PROFILES.filter((p) => ids.includes(p.id)) };
}

beforeEach(() => {
  fake.reset();
  mocks.createClient.mockReset().mockImplementation(async () => fake.client);
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-11-01T15:00:00Z"));
  return () => vi.useRealTimers();
});

describe("reportGroupKey (moderacao.md › Agrupamento)", () => {
  it("groups by message, then by person (person reports have no snapshot), else by report", () => {
    expect(reportGroupKey({ id: "r", messageId: M1, reportedUserId: ANA, snapshot: "x" })).toBe(
      `m:${M1}`,
    );
    expect(reportGroupKey({ id: "r", messageId: null, reportedUserId: ANA, snapshot: null })).toBe(
      `u:${ANA}`,
    );
    // Mensagem já excluída (message_id nulo, snapshot preservado) não vira "denúncia da pessoa".
    expect(reportGroupKey({ id: "r9", messageId: null, reportedUserId: ANA, snapshot: "x" })).toBe(
      "r:r9",
    );
  });
});

describe("listReportGroups", () => {
  const open = [
    report("r2", { created_at: "2026-11-01T09:00:00Z", reason: "spam", details: "link" }),
    report("r1", { created_at: "2026-11-01T10:00:00Z", details: "ofendeu" }),
    report("r3", { created_at: "2026-11-01T11:00:00Z" }),
    report("r4", {
      message_id: null,
      reported_user_id: BRUNO,
      message_snapshot: null,
      reason: "scam",
      created_at: "2026-11-01T12:00:00Z",
    }),
    report("r5", {
      message_id: null,
      message_snapshot: "deleted msg",
      created_at: "2026-11-01T13:00:00Z",
    }),
  ];

  function setup(rows: Report[]): void {
    fake.onQuery((query) => {
      switch (query.table) {
        case "reports":
          return { data: rows };
        case "messages":
          return { data: [{ id: M1, sender_id: ANA, room_id: ROOM }] };
        case "chat_rooms":
          return { data: [{ id: ROOM, kind: "class", class_id: CLASS_ID }] };
        case "classes":
          return { data: [{ id: CLASS_ID, name: "Turma Raio" }] };
        case "profiles":
          return profilesIn(query);
        default:
          return undefined;
      }
    });
  }

  it("groups open reports by target, oldest first, with the most cited reason", async () => {
    setup(open);
    const groups = await listReportGroups("open");
    expect(groups).toEqual([
      {
        leadId: "r2",
        kind: "message",
        reportIds: ["r2", "r1", "r3"],
        count: 3,
        topReason: "harassment",
        topDetails: "ofendeu",
        firstAt: "2026-11-01T09:00:00Z",
        snapshot: "you are dumb",
        authorId: ANA,
        authorName: "Ana",
        roomLabel: "Turma Raio",
        status: "open",
        resolvedAt: null,
        resolvedByName: null,
      },
      expect.objectContaining({
        leadId: "r4",
        kind: "person",
        count: 1,
        topReason: "scam",
        authorId: BRUNO,
        authorName: "Bruno",
        roomLabel: null,
      }),
      expect.objectContaining({ leadId: "r5", kind: "message", authorId: ANA, roomLabel: null }),
    ]);
    const [reports] = findQueries(fake, "reports");
    expect(opsOf(reports)).toEqual([
      "select(id, reason, details, message_id, reported_user_id, message_snapshot, status, created_at, resolved_at, resolved_by, resolution_note)",
      'order(created_at,{"ascending":true})',
      "limit(500)",
      "eq(status,open)",
    ]);
    expect(opsOf(findQueries(fake, "messages")[0])).toContain(`in(id,${JSON.stringify([M1])})`);
  });

  it("lists closed reports newest first and names who resolved the latest one", async () => {
    setup([
      report("r1", { status: "resolved", resolved_at: "2026-11-01T12:00:00Z", resolved_by: ADMIN }),
      report("r2", {
        status: "dismissed",
        resolved_at: "2026-11-01T11:00:00Z",
        resolved_by: BRUNO,
      }),
    ]);
    const [group] = (await listReportGroups("closed")) ?? [];
    expect(group).toMatchObject({
      status: "resolved",
      resolvedAt: "2026-11-01T12:00:00Z",
      resolvedByName: "Admin Zé",
    });
    const [reports] = findQueries(fake, "reports");
    expect(opsOf(reports)).toContain('order(created_at,{"ascending":false})');
    expect(opsOf(reports)).toContain('in(status,["resolved","dismissed"])');
  });

  it("labels general/DM rooms and skips lookups when there is nothing to resolve", async () => {
    fake.onQuery((query) => {
      if (query.table === "reports") return { data: [report("r1", {})] };
      if (query.table === "messages")
        return { data: [{ id: M1, sender_id: null, room_id: GENERAL }] };
      if (query.table === "chat_rooms")
        return { data: [{ id: GENERAL, kind: "general", class_id: null }] };
      return { data: [] };
    });
    const [group] = (await listReportGroups("open")) ?? [];
    expect(group).toMatchObject({ roomLabel: "Geral", authorId: null, authorName: null });
    expect(findQueries(fake, "classes")).toHaveLength(0);

    fake.reset();
    fake.onQuery((query) => (query.table === "reports" ? { data: [] } : undefined));
    await expect(listReportGroups("open")).resolves.toEqual([]);
    expect(fake.queries.map((query) => query.table)).toEqual(["reports"]);
  });

  it("returns null when the queue cannot be read", async () => {
    fake.onQuery(() => ({ error: { code: "42501", message: "rls" } }));
    await expect(listReportGroups("open")).resolves.toBeNull();
  });
});

describe("getReportDetail", () => {
  type Db = {
    reports: Report[];
    messages: {
      id: string;
      body: string;
      created_at: string;
      deleted_at: string | null;
      sender_id: string | null;
      room_id: string;
    }[];
    bans: {
      user_id: string;
      kind: "ban" | "suspension";
      revoked_at: string | null;
      expires_at: string | null;
    }[];
    suspendedUntil: string | null;
  };

  /** Responde as consultas a partir de um "banco" em memória (filtros eq/in/is/lt/gt aplicados de verdade). */
  function serve(db: Db): void {
    fake.onQuery((query) => {
      const eq = (column: string) => opValue(query, "eq", column);
      if (query.table === "profiles") {
        if (hasOp(query, "select", "suspended_until")) {
          return { data: { suspended_until: db.suspendedUntil } };
        }
        return profilesIn(query);
      }
      if (query.table === "chat_rooms") {
        if (hasOp(query, "in", "kind", ["general", "class"]))
          return { data: [{ id: GENERAL }, { id: ROOM }] };
        return { data: [{ id: ROOM, kind: "class", class_id: CLASS_ID }] };
      }
      if (query.table === "classes") return { data: [{ id: CLASS_ID, name: "Turma Raio" }] };
      if (query.table === "bans")
        return { data: db.bans.filter((b) => b.user_id === eq("user_id")) };
      if (query.table === "messages") {
        let rows = db.messages;
        if (eq("id")) rows = rows.filter((m) => m.id === eq("id"));
        if (eq("room_id")) rows = rows.filter((m) => m.room_id === eq("room_id"));
        if (eq("sender_id")) rows = rows.filter((m) => m.sender_id === eq("sender_id"));
        const roomIn = opValue(query, "in", "room_id") as string[] | undefined;
        if (roomIn) rows = rows.filter((m) => roomIn.includes(m.room_id));
        const lt = opValue(query, "lt", "created_at") as string | undefined;
        const gt = opValue(query, "gt", "created_at") as string | undefined;
        if (lt) rows = rows.filter((m) => m.created_at < lt);
        if (gt) rows = rows.filter((m) => m.created_at > gt);
        const order = query.ops.find((op) => op.method === "order");
        const asc = (order?.args[1] as { ascending?: boolean } | undefined)?.ascending !== false;
        rows = [...rows].sort((a, b) =>
          asc ? a.created_at.localeCompare(b.created_at) : b.created_at.localeCompare(a.created_at),
        );
        const limit = opValue(query, "limit") as number | undefined;
        if (limit) rows = rows.slice(0, limit);
        return hasOp(query, "maybeSingle") ? { data: rows[0] ?? null } : { data: rows };
      }
      if (query.table === "reports") {
        const head = query.ops.some(
          (op) => op.method === "select" && (op.args[1] as { head?: boolean } | undefined)?.head,
        );
        if (head && eq("reported_user_id")) {
          return {
            count: db.reports.filter((r) => r.reported_user_id === eq("reported_user_id")).length,
          };
        }
        if (head && eq("messages.sender_id")) {
          const sender = eq("messages.sender_id");
          return {
            count: db.reports.filter((r) =>
              db.messages.some((m) => m.id === r.message_id && m.sender_id === sender),
            ).length,
          };
        }
        let rows = db.reports;
        if (eq("id")) rows = rows.filter((r) => r.id === eq("id"));
        if (eq("message_id")) rows = rows.filter((r) => r.message_id === eq("message_id"));
        if (eq("reported_user_id"))
          rows = rows.filter((r) => r.reported_user_id === eq("reported_user_id"));
        if (hasOp(query, "is", "message_snapshot", null))
          rows = rows.filter((r) => r.message_snapshot === null);
        if (eq("status")) rows = rows.filter((r) => r.status === eq("status"));
        rows = [...rows].sort((a, b) => a.created_at.localeCompare(b.created_at));
        return hasOp(query, "maybeSingle") ? { data: rows[0] ?? null } : { data: rows };
      }
      return undefined;
    });
  }

  function message(id: string, minute: number, overrides: Partial<Db["messages"][number]> = {}) {
    return {
      id,
      body: `m${minute}`,
      created_at: `2026-11-01T12:${String(minute).padStart(2, "0")}:00Z`,
      deleted_at: null,
      sender_id: BRUNO,
      room_id: ROOM,
      ...overrides,
    };
  }

  function messageDb(): Db {
    const context = Array.from({ length: 8 }, (_, i) =>
      message(`00000000-0000-4000-8000-0000000000${String(i + 10)}`, i < 6 ? i : i + 10),
    );
    return {
      reports: [
        report("r1", { created_at: "2026-11-01T13:00:00Z" }),
        report("r2", { created_at: "2026-11-01T13:05:00Z", reason: "spam" }),
        report("r9", {
          message_id: null,
          reported_user_id: BRUNO,
          message_snapshot: null,
          created_at: "2026-11-01T14:00:00Z",
        }),
      ],
      messages: [
        ...context,
        message(M1, 10, { body: "you are dumb", sender_id: ANA, deleted_at: null }),
        message("00000000-0000-4000-8000-000000000099", 30, { room_id: GENERAL }),
      ],
      bans: [
        { user_id: ANA, kind: "suspension", revoked_at: null, expires_at: "2026-11-02T00:00:00Z" },
        { user_id: ANA, kind: "suspension", revoked_at: "2026-10-01T00:00:00Z", expires_at: null },
      ],
      suspendedUntil: "2026-11-02T00:00:00Z",
    };
  }

  it("returns 'error' on a read failure and null for an unknown report", async () => {
    fake.onQuery(() => ({ error: { code: "XX000", message: "x" } }));
    await expect(getReportDetail("r1")).resolves.toBe("error");
    fake.onQuery(() => ({ data: null }));
    await expect(getReportDetail("nope")).resolves.toBeNull();
  });

  it("builds a message report: ±5 context in the same room, author, suspension and next open target", async () => {
    serve(messageDb());
    const detail = await getReportDetail("r1");
    if (!detail || detail === "error") throw new Error("expected a detail");
    expect(detail.kind).toBe("message");
    expect(detail.reports.map((r) => r.id)).toEqual(["r1", "r2"]);
    expect(detail.openIds).toEqual(["r1", "r2"]);
    expect(detail.closedIds).toEqual([]);
    expect(detail.message).toEqual({ id: M1, deleted: false, roomLabel: "Turma Raio" });
    expect(detail.snapshot).toBe("you are dumb");
    // 5 antes (das 6), a denunciada e 2 depois — só da mesma sala.
    expect(detail.context.map((c) => c.body)).toEqual([
      "m1",
      "m2",
      "m3",
      "m4",
      "m5",
      "you are dumb",
      "m16",
      "m17",
    ]);
    expect(detail.context.filter((c) => c.reported).map((c) => c.id)).toEqual([M1]);
    expect(detail.context[0]).toMatchObject({ senderName: "Bruno", senderAvatar: "avatar-02" });
    expect(detail.authorId).toBe(ANA);
    expect(detail.author).toEqual({
      id: ANA,
      displayName: "Ana",
      avatarKey: "avatar-01",
      role: "student",
      suspendedUntil: "2026-11-02T00:00:00Z",
      banned: false,
    });
    expect(detail.history.suspensions).toBe(2);
    expect(detail.history.bans).toBe(0);
    expect(detail.nextOpenId).toBe("r9");
    expect(detail.resolvedByName).toBeNull();
  });

  it("hides an expired suspension and flags a non-revoked ban", async () => {
    const db = messageDb();
    db.suspendedUntil = "2026-11-01T14:59:59Z";
    db.bans = [{ user_id: ANA, kind: "ban", revoked_at: null, expires_at: null }];
    serve(db);
    const detail = await getReportDetail("r1");
    if (!detail || detail === "error") throw new Error("expected a detail");
    expect(detail.author).toMatchObject({ suspendedUntil: null, banned: true });
    expect(detail.history).toMatchObject({ suspensions: 0, bans: 1 });
  });

  // QA-UNIT-01: `report_message` grava `reported_user_id = sender_id` (functions_social.sql:347-348); somar a
  // contagem por `reported_user_id` com a do join `messages.sender_id` conta cada denúncia de mensagem duas vezes.
  it("counts each report against the author once in the history (QA-UNIT-01)", async () => {
    serve(messageDb());
    const detail = await getReportDetail("r1");
    if (!detail || detail === "error") throw new Error("expected a detail");
    // r1 e r2 são as duas únicas denúncias contra a Ana.
    expect(detail.history.reports).toBe(2);
  });

  it("builds a person report from public rooms only (never DMs), last 20, chronological", async () => {
    const db = messageDb();
    db.messages.push(
      message("00000000-0000-4000-8000-000000000098", 40, {
        room_id: "abababab-0000-4000-8000-000000000000",
        body: "dm text",
      }),
    );
    serve(db);
    const detail = await getReportDetail("r9");
    if (!detail || detail === "error") throw new Error("expected a detail");
    expect(detail.kind).toBe("person");
    expect(detail.message).toBeNull();
    expect(detail.authorId).toBe(BRUNO);
    expect(detail.context.map((c) => c.body)).not.toContain("dm text");
    expect(detail.context.at(-1)?.body).toBe("m30");
    expect(detail.context.every((c) => c.senderName === "Bruno" && !c.reported)).toBe(true);
    const publicRooms = findQueries(fake, "chat_rooms").filter((query) =>
      hasOp(query, "in", "kind", ["general", "class"]),
    );
    expect(publicRooms).toHaveLength(1);
    const history = findQueries(fake, "messages").find((query) =>
      hasOp(query, "eq", "sender_id", BRUNO),
    );
    expect(opsOf(history)).toEqual(
      expect.arrayContaining([`in(room_id,${JSON.stringify([GENERAL, ROOM])})`, "limit(20)"]),
    );
    // Grupo da pessoa: só denúncias sem snapshot.
    const group = findQueries(fake, "reports").find((query) =>
      hasOp(query, "is", "message_snapshot", null),
    );
    expect(opsOf(group)).toContain(`eq(reported_user_id,${BRUNO})`);
    expect(detail.nextOpenId).toBe("r1");
  });

  it("names who closed the group last and lists closed ids", async () => {
    const db = messageDb();
    db.reports = [
      report("r1", { status: "resolved", resolved_at: "2026-11-01T13:30:00Z", resolved_by: BRUNO }),
      report("r2", {
        status: "dismissed",
        resolved_at: "2026-11-01T14:30:00Z",
        resolved_by: ADMIN,
      }),
    ];
    serve(db);
    const detail = await getReportDetail("r1");
    if (!detail || detail === "error") throw new Error("expected a detail");
    expect(detail.closedIds).toEqual(["r1", "r2"]);
    expect(detail.openIds).toEqual([]);
    expect(detail.resolvedByName).toBe("Admin Zé");
    expect(detail.nextOpenId).toBeNull();
  });

  it("keeps working when the reported message no longer exists (lone report, no author lookup)", async () => {
    const db = messageDb();
    db.reports = [
      report("r5", { message_id: null, reported_user_id: null, message_snapshot: "gone" }),
    ];
    serve(db);
    const detail = await getReportDetail("r5");
    if (!detail || detail === "error") throw new Error("expected a detail");
    expect(detail).toMatchObject({
      kind: "message",
      message: null,
      context: [],
      author: null,
      authorId: null,
    });
    expect(findQueries(fake, "bans")).toHaveLength(0);
  });

  it("returns 'error' when the group cannot be read", async () => {
    fake.onQuery((query) =>
      hasOp(query, "maybeSingle")
        ? { data: report("r1", {}) }
        : { error: { code: "XX000", message: "x" } },
    );
    await expect(getReportDetail("r1")).resolves.toBe("error");
  });
});

describe("listXpAnomalies", () => {
  it("asks for the last 30 days and maps the rows", async () => {
    fake.onRpc(() => ({
      data: [
        {
          user_id: ANA,
          display_name: "Ana",
          reason: "daily_cap",
          days_at_cap: 4,
          completed_games: 80,
          median_time_ratio: 0.4,
        },
        {
          user_id: BRUNO,
          display_name: "Bruno",
          reason: "fast",
          days_at_cap: 0,
          completed_games: 12,
          median_time_ratio: null,
        },
      ],
    }));
    await expect(listXpAnomalies()).resolves.toEqual([
      {
        userId: ANA,
        displayName: "Ana",
        reason: "daily_cap",
        daysAtCap: 4,
        completedGames: 80,
        medianTimeRatio: 0.4,
      },
      {
        userId: BRUNO,
        displayName: "Bruno",
        reason: "fast",
        daysAtCap: 0,
        completedGames: 12,
        medianTimeRatio: null,
      },
    ]);
    expect(fake.rpcCalls).toEqual([{ name: "admin_list_xp_anomalies", args: { p_days: 30 } }]);
  });

  it("returns null on error and [] without data", async () => {
    fake.onRpc(() => ({ error: { code: "P0001", message: "FORBIDDEN" } }));
    await expect(listXpAnomalies()).resolves.toBeNull();
    fake.onRpc(() => ({ data: null }));
    await expect(listXpAnomalies()).resolves.toEqual([]);
  });
});
