// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Env fictícia mínima (mesmos formatos do .env.example).
const ENV = {
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:55321",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_EXAMPLE_not_a_real_key",
  NEXT_PUBLIC_SITE_URL: "https://bitenglish.example.com",
  SUPABASE_SECRET_KEY: "sb_secret_EXAMPLE_not_a_real_key",
};

async function load(extra: Record<string, string> = {}) {
  for (const [key, value] of Object.entries({ ...ENV, ...extra })) vi.stubEnv(key, value);
  vi.resetModules();
  const [robots, sitemap, seo] = await Promise.all([
    import("./robots"),
    import("./sitemap"),
    import("./(marketing)/seo"),
  ]);
  return { robots, sitemap, seo };
}

beforeEach(() => vi.resetModules());
afterEach(() => vi.unstubAllEnvs());

describe("robots.txt", () => {
  it("allows the public pages and blocks admin, api, authenticated and auth routes", async () => {
    const { robots } = await load();
    const result = robots.default();
    const rule = Array.isArray(result.rules) ? result.rules[0] : result.rules;

    expect(rule?.allow).toEqual(["/", "/termos", "/privacidade"]);
    for (const path of ["/admin", "/api/", "/inicio", "/perfil", "/onboarding", "/u/", "/entrar"]) {
      expect(robots.DISALLOWED_PATHS).toContain(path);
    }
    for (const path of ["/termos", "/privacidade"]) {
      expect(robots.DISALLOWED_PATHS.some((prefix) => path.startsWith(prefix))).toBe(false);
    }
    expect(result.sitemap).toBe("https://bitenglish.example.com/sitemap.xml");
  });

  it("blocks everything in Vercel Preview (staging)", async () => {
    const { robots, seo } = await load({ VERCEL_ENV: "preview" });
    expect(robots.default()).toEqual({ rules: { userAgent: "*", disallow: "/" } });
    expect(seo.isIndexable()).toBe(false);
  });

  it("is indexable in production", async () => {
    const { seo } = await load({ VERCEL_ENV: "production", ...PRODUCTION_ONLY });
    expect(seo.isIndexable()).toBe(true);
  });
});

const PRODUCTION_ONLY = {
  CRON_SECRET: "EXAMPLE-cron-secret-not-real-0000000000",
  VAPID_PRIVATE_KEY: "EXAMPLE-vapid-private-key-not-real-00000000",
  VAPID_SUBJECT: "mailto:contato@example.com",
  NEXT_PUBLIC_VAPID_PUBLIC_KEY:
    "EXAMPLE-vapid-public-key-not-a-real-value-000000000000000000000000000000000000000000000",
};

describe("sitemap.xml", () => {
  it("lists only the 3 public pages with absolute URLs", async () => {
    const { sitemap } = await load();
    const entries = sitemap.default();
    expect(entries.map((entry) => entry.url)).toEqual([
      "https://bitenglish.example.com/",
      "https://bitenglish.example.com/termos",
      "https://bitenglish.example.com/privacidade",
    ]);
    expect(entries[1]?.lastModified).toEqual(new Date(Date.UTC(2026, 10, 1)));
  });
});

describe("publicPageMetadata", () => {
  it("builds a unique title, canonical and Open Graph for a page", async () => {
    const { seo } = await load();
    const metadata = seo.publicPageMetadata({
      title: "Termos de uso",
      description: "Descrição.",
      path: "/termos",
    });
    expect(metadata.title).toBe("Termos de uso");
    expect(metadata.alternates?.canonical).toBe("/termos");
    expect(metadata.openGraph).toMatchObject({
      title: "Termos de uso · BitEnglish",
      url: "/termos",
      siteName: "BitEnglish",
      locale: "pt_BR",
      type: "website",
    });
  });
});
