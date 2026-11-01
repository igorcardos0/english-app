// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  assertValidEnv,
  EnvValidationError,
  getServerEnv,
  parsePublicEnv,
  parseServerEnv,
  type EnvSource,
} from "./env";

// Valores fictícios (mesmos formatos do .env.example).
const VALID_ENV = {
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_EXAMPLE_not_a_real_key",
  NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
  NEXT_PUBLIC_VAPID_PUBLIC_KEY:
    "EXAMPLE-vapid-public-key-not-a-real-value-000000000000000000000000000000000000000000000",
  SUPABASE_SECRET_KEY: "sb_secret_EXAMPLE_not_a_real_key",
  CRON_SECRET: "EXAMPLE-cron-secret-not-real-0000000000",
  VAPID_PRIVATE_KEY: "EXAMPLE-vapid-private-key-not-real-00000000",
  VAPID_SUBJECT: "mailto:contato@example.com",
  AI_TUTOR_ENABLED: "false",
} as const satisfies EnvSource;

const MINIMAL_ENV = {
  NEXT_PUBLIC_SUPABASE_URL: VALID_ENV.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: VALID_ENV.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  NEXT_PUBLIC_SITE_URL: VALID_ENV.NEXT_PUBLIC_SITE_URL,
  SUPABASE_SECRET_KEY: VALID_ENV.SUPABASE_SECRET_KEY,
} as const satisfies EnvSource;

function problemsOf(run: () => unknown): readonly string[] {
  try {
    run();
  } catch (error) {
    if (error instanceof EnvValidationError) return error.problems;
    throw error;
  }
  throw new Error("expected EnvValidationError, but validation passed");
}

describe("parseServerEnv", () => {
  it("accepts a complete valid environment and coerces AI_TUTOR_ENABLED", () => {
    const env = parseServerEnv({ ...VALID_ENV, AI_TUTOR_ENABLED: "true", ANTHROPIC_API_KEY: "x" });

    expect(env.AI_TUTOR_ENABLED).toBe(true);
    expect(env.NEXT_PUBLIC_SITE_URL).toBe("http://localhost:3000");
  });

  it("accepts the minimal environment outside production and defaults AI_TUTOR_ENABLED to false", () => {
    const env = parseServerEnv(MINIMAL_ENV);

    expect(env.AI_TUTOR_ENABLED).toBe(false);
    expect(env.CRON_SECRET).toBeUndefined();
    expect(env.VAPID_PRIVATE_KEY).toBeUndefined();
  });

  describe("CSP_MODE", () => {
    it("defaults to enforce when absent or empty", () => {
      expect(parseServerEnv(MINIMAL_ENV).CSP_MODE).toBe("enforce");
      expect(parseServerEnv({ ...MINIMAL_ENV, CSP_MODE: " " }).CSP_MODE).toBe("enforce");
    });

    it.each(["enforce", "report-only"] as const)("accepts %s", (mode) => {
      expect(parseServerEnv({ ...VALID_ENV, CSP_MODE: mode }).CSP_MODE).toBe(mode);
    });

    it.each(["Report-Only", "report_only", "off", "true"])("rejects %s (fails closed)", (mode) => {
      expect(problemsOf(() => parseServerEnv({ ...VALID_ENV, CSP_MODE: mode }))).toEqual([
        'CSP_MODE: deve ser "enforce" ou "report-only"',
      ]);
    });

    it("is a server variable (not returned by parsePublicEnv)", () => {
      expect(parsePublicEnv({ ...MINIMAL_ENV, CSP_MODE: "report-only" })).not.toHaveProperty(
        "CSP_MODE",
      );
    });
  });

  it("reports every missing required variable by name", () => {
    const problems = problemsOf(() => parseServerEnv({}));

    expect(problems).toEqual(
      expect.arrayContaining([
        "NEXT_PUBLIC_SUPABASE_URL: obrigatória, mas não definida",
        "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: obrigatória, mas não definida",
        "NEXT_PUBLIC_SITE_URL: obrigatória, mas não definida",
        "SUPABASE_SECRET_KEY: obrigatória, mas não definida",
      ]),
    );
  });

  it("treats empty strings as missing", () => {
    const problems = problemsOf(() =>
      parseServerEnv({ ...MINIMAL_ENV, NEXT_PUBLIC_SUPABASE_URL: "  " }),
    );

    expect(problems).toEqual(["NEXT_PUBLIC_SUPABASE_URL: obrigatória, mas não definida"]);
  });

  it.each([
    ["NEXT_PUBLIC_SUPABASE_URL", "not-a-url"],
    ["NEXT_PUBLIC_SUPABASE_URL", "ftp://example.com"],
    ["NEXT_PUBLIC_SITE_URL", "https://bitenglish.example.com/"],
    ["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "eyJhbGciOiJIUzI1NiJ9.legacy-anon"],
    ["SUPABASE_SECRET_KEY", "eyJhbGciOiJIUzI1NiJ9.legacy-service-role"],
    ["CRON_SECRET", "too-short"],
    ["VAPID_PRIVATE_KEY", "not base64url!"],
    ["NEXT_PUBLIC_VAPID_PUBLIC_KEY", "AAAA"],
    ["VAPID_SUBJECT", "http://example.com"],
    ["AI_TUTOR_ENABLED", "yes"],
  ])("rejects an invalid %s", (name, value) => {
    const problems = problemsOf(() => parseServerEnv({ ...VALID_ENV, [name]: value }));

    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(new RegExp(`^${name}: `));
  });

  it("never includes variable values in the error message", () => {
    const secretLike = "sb_secret_EXAMPLE_value_that_must_not_leak";

    const run = () =>
      parseServerEnv({ ...VALID_ENV, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: secretLike });

    expect(run).toThrow(EnvValidationError);
    expect(run).not.toThrow(secretLike);
  });

  it("rejects a secret key placed in NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", () => {
    const problems = problemsOf(() =>
      parseServerEnv({ ...VALID_ENV, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_secret_EXAMPLE" }),
    );

    expect(problems).toEqual([
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: contém uma chave SECRETA (sb_secret_); use a chave publishable (sb_publishable_)",
    ]);
  });

  it("rejects secrets in any other NEXT_PUBLIC_ variable", () => {
    const problems = problemsOf(() =>
      parseServerEnv({ ...VALID_ENV, NEXT_PUBLIC_SUPABASE_SECRET_KEY: "sb_secret_EXAMPLE" }),
    );

    expect(problems).toEqual([
      "NEXT_PUBLIC_SUPABASE_SECRET_KEY: contém um segredo; nunca prefixe segredos com NEXT_PUBLIC_",
    ]);
  });

  describe("AI tutor conditional rule", () => {
    it("requires ANTHROPIC_API_KEY when AI_TUTOR_ENABLED=true", () => {
      const problems = problemsOf(() => parseServerEnv({ ...VALID_ENV, AI_TUTOR_ENABLED: "true" }));

      expect(problems).toEqual(["ANTHROPIC_API_KEY: obrigatória quando AI_TUTOR_ENABLED=true"]);
    });

    it("reports the conditional rule together with other invalid variables", () => {
      const problems = problemsOf(() =>
        parseServerEnv({ ...VALID_ENV, NEXT_PUBLIC_SITE_URL: "nope", AI_TUTOR_ENABLED: "true" }),
      );

      expect(problems).toEqual(
        expect.arrayContaining([
          expect.stringMatching(/^NEXT_PUBLIC_SITE_URL: /),
          "ANTHROPIC_API_KEY: obrigatória quando AI_TUTOR_ENABLED=true",
        ]),
      );
    });

    it("does not require ANTHROPIC_API_KEY when the tutor is disabled", () => {
      expect(() => parseServerEnv({ ...VALID_ENV, AI_TUTOR_ENABLED: "false" })).not.toThrow();
    });
  });

  describe("production-only requirements", () => {
    it("requires CRON_SECRET and VAPID keys when VERCEL_ENV=production", () => {
      const problems = problemsOf(() =>
        parseServerEnv({ ...MINIMAL_ENV, VERCEL_ENV: "production" }),
      );

      expect(problems).toEqual([
        "CRON_SECRET: obrigatória quando VERCEL_ENV=production",
        "VAPID_PRIVATE_KEY: obrigatória quando VERCEL_ENV=production",
        "VAPID_SUBJECT: obrigatória quando VERCEL_ENV=production",
        "NEXT_PUBLIC_VAPID_PUBLIC_KEY: obrigatória quando VERCEL_ENV=production",
      ]);
    });

    it("keeps them optional in preview", () => {
      expect(() => parseServerEnv({ ...MINIMAL_ENV, VERCEL_ENV: "preview" })).not.toThrow();
    });

    it("accepts the complete environment in production", () => {
      expect(() => parseServerEnv({ ...VALID_ENV, VERCEL_ENV: "production" })).not.toThrow();
    });
  });
});

describe("parsePublicEnv", () => {
  it("returns only public variables", () => {
    const env = parsePublicEnv(VALID_ENV);

    expect(Object.keys(env).sort()).toEqual([
      "NEXT_PUBLIC_SITE_URL",
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
      "NEXT_PUBLIC_SUPABASE_URL",
      "NEXT_PUBLIC_VAPID_PUBLIC_KEY",
    ]);
  });

  it("does not require server variables", () => {
    const publicOnly = { ...MINIMAL_ENV, SUPABASE_SECRET_KEY: undefined };

    expect(() => parsePublicEnv(publicOnly)).not.toThrow();
  });
});

describe("assertValidEnv", () => {
  it("throws a message that lists the variable and the docs", () => {
    expect(() => assertValidEnv({ ...MINIMAL_ENV, NEXT_PUBLIC_SUPABASE_URL: undefined })).toThrow(
      /NEXT_PUBLIC_SUPABASE_URL: obrigatória[\s\S]*docs\/infra\/env\.md/,
    );
  });
});

describe("runtime accessors", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("getPublicEnv reads NEXT_PUBLIC_ variables from process.env", async () => {
    for (const [key, value] of Object.entries(MINIMAL_ENV)) vi.stubEnv(key, value);
    const env = await import("./env");

    expect(env.getPublicEnv().NEXT_PUBLIC_SITE_URL).toBe(MINIMAL_ENV.NEXT_PUBLIC_SITE_URL);
  });

  it("getServerEnv validates process.env on the server", async () => {
    for (const [key, value] of Object.entries(MINIMAL_ENV)) vi.stubEnv(key, value);
    const env = await import("./env");

    expect(env.getServerEnv().SUPABASE_SECRET_KEY).toBe(MINIMAL_ENV.SUPABASE_SECRET_KEY);
  });

  it("getServerEnv throws when called in the browser", () => {
    vi.stubGlobal("window", {});

    expect(() => getServerEnv()).toThrow("getServerEnv() só pode ser chamado no servidor.");
  });

  it("getPublicEnv throws when a public variable is missing", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.resetModules();
    const env = await import("./env");

    expect(() => env.getPublicEnv()).toThrow(/NEXT_PUBLIC_SUPABASE_URL/);
  });
});
