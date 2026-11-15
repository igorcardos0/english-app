import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({ env: {} as Record<string, unknown> }));
vi.mock("@/lib/env", () => ({ getServerEnv: () => mocks.env }));

const { getAiServerStatus } = await import("./availability");

beforeEach(() => {
  mocks.env = {};
});

describe("getAiServerStatus (SR-FE-23)", () => {
  it("needs AI_TUTOR_ENABLED === true and a non-empty key", () => {
    mocks.env = { AI_TUTOR_ENABLED: true, ANTHROPIC_API_KEY: "test-key" };
    expect(getAiServerStatus()).toEqual({ envEnabled: true, keyConfigured: true });
    mocks.env = { AI_TUTOR_ENABLED: "true", ANTHROPIC_API_KEY: "" };
    expect(getAiServerStatus()).toEqual({ envEnabled: false, keyConfigured: false });
    mocks.env = { AI_TUTOR_ENABLED: false };
    expect(getAiServerStatus()).toEqual({ envEnabled: false, keyConfigured: false });
  });

  it("never returns the key itself", () => {
    mocks.env = { AI_TUTOR_ENABLED: true, ANTHROPIC_API_KEY: "test-key-value" };
    expect(JSON.stringify(getAiServerStatus())).not.toContain("test-key-value");
  });
});
