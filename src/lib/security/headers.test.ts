// @vitest-environment node
import { describe, expect, it } from "vitest";

import { THEME_INIT_SCRIPT_HASH } from "@/lib/theme/init-script";

import {
  baseSecurityHeaders,
  buildCsp,
  cspHeaderName,
  SERVICE_WORKER_CSP,
  STATIC_PATHS,
  supabaseOrigins,
  TURNSTILE_PATHS,
} from "./headers";

// Valores fictícios (mesmo formato do .env.example / de produção).
const PROD = {
  isDev: false,
  supabaseUrl: "https://abcdefghijklmnop.supabase.co",
  siteUrl: "https://bitenglish.example.com",
} as const;
const LOCAL = {
  isDev: false,
  supabaseUrl: "http://127.0.0.1:55321",
  siteUrl: "http://localhost:3000",
} as const;
const NONCE = "AAAAAAAAAAAAAAAAAAAAAA==";

/** Mapa diretiva → fontes, para asserts exatos. */
function directives(csp: string): Map<string, string[]> {
  return new Map(
    csp.split("; ").map((part) => {
      const [name = "", ...values] = part.split(" ");
      return [name, values];
    }),
  );
}

describe("buildCsp — página dinâmica (nonce) em produção", () => {
  const csp = buildCsp({ ...PROD, nonce: NONCE });
  const d = directives(csp);

  it("emits exactly the SR-FE-50 directives, in order", () => {
    expect([...d.keys()]).toEqual([
      "default-src",
      "script-src",
      "style-src",
      "img-src",
      "font-src",
      "connect-src",
      "media-src",
      "worker-src",
      "manifest-src",
      "frame-src",
      "object-src",
      "base-uri",
      "form-action",
      "frame-ancestors",
      "upgrade-insecure-requests",
    ]);
    expect(d.get("default-src")).toEqual(["'self'"]);
    expect(d.get("style-src")).toEqual(["'self'", "'unsafe-inline'"]);
    expect(d.get("img-src")).toEqual(["'self'", "data:", "blob:"]);
    expect(d.get("font-src")).toEqual(["'self'"]);
    expect(d.get("media-src")).toEqual(["'none'"]);
    expect(d.get("worker-src")).toEqual(["'self'"]);
    expect(d.get("manifest-src")).toEqual(["'self'"]);
    expect(d.get("form-action")).toEqual(["'self'"]);
  });

  it("uses nonce + theme hash + strict-dynamic, without unsafe-inline or unsafe-eval", () => {
    expect(d.get("script-src")).toEqual([
      "'self'",
      `'nonce-${NONCE}'`,
      THEME_INIT_SCRIPT_HASH,
      "'strict-dynamic'",
    ]);
    expect(csp).not.toContain("'unsafe-eval'");
    expect(d.get("script-src")).not.toContain("'unsafe-inline'");
  });

  it("derives connect-src from the Supabase URL, without wildcards", () => {
    expect(d.get("connect-src")).toEqual([
      "'self'",
      "https://abcdefghijklmnop.supabase.co",
      "wss://abcdefghijklmnop.supabase.co",
    ]);
    expect(csp).not.toMatch(/\*/);
  });

  it("blocks frames, plugins, base and framing", () => {
    expect(d.get("frame-src")).toEqual(["'none'"]);
    expect(d.get("object-src")).toEqual(["'none'"]);
    expect(d.get("base-uri")).toEqual(["'none'"]);
    expect(d.get("frame-ancestors")).toEqual(["'none'"]);
  });

  it("never lists third-party hosts or broad schemes as script/frame/connect sources (SR-FE-54)", () => {
    for (const name of ["script-src", "frame-src", "connect-src"]) {
      for (const value of d.get(name) ?? []) {
        expect(["*", "https:", "http:", "data:", "blob:"]).not.toContain(value);
        expect(value).not.toContain("cloudflare");
      }
    }
  });

  it("has no report-uri outside the Report-Only phase", () => {
    expect(d.has("report-uri")).toBe(false);
  });
});

describe("buildCsp — página estática (sem nonce)", () => {
  const csp = buildCsp(PROD);
  const d = directives(csp);

  it("uses 'self' 'unsafe-inline' only, without nonce, hash or unsafe-eval", () => {
    expect(d.get("script-src")).toEqual(["'self'", "'unsafe-inline'"]);
    expect(csp).not.toContain("nonce-");
    expect(csp).not.toContain("sha256-");
    expect(csp).not.toContain(THEME_INIT_SCRIPT_HASH);
    expect(csp).not.toContain("'unsafe-eval'");
    expect(csp).not.toContain("'strict-dynamic'");
  });

  it("keeps the other directives identical to the dynamic policy", () => {
    const dynamic = directives(buildCsp({ ...PROD, nonce: NONCE }));
    for (const [name, values] of dynamic) {
      if (name !== "script-src") expect(d.get(name)).toEqual(values);
    }
  });
});

describe("buildCsp — desenvolvimento e ambiente local", () => {
  it("adds unsafe-eval and the HMR websocket only when isDev", () => {
    const dev = directives(
      buildCsp({ ...LOCAL, isDev: true, nonce: NONCE, siteUrl: "http://localhost:3100" }),
    );
    expect(dev.get("script-src")).toContain("'unsafe-eval'");
    expect(dev.get("connect-src")).toEqual([
      "'self'",
      "http://127.0.0.1:55321",
      "ws://127.0.0.1:55321",
      "ws://localhost:3100",
    ]);
    expect(dev.has("upgrade-insecure-requests")).toBe(false);
  });

  it.each([
    ["dinâmica", { nonce: NONCE }],
    ["estática", {}],
  ])("never contains unsafe-eval outside dev (%s)", (_label, extra) => {
    expect(buildCsp({ ...PROD, ...extra })).not.toContain("unsafe-eval");
    expect(buildCsp({ ...LOCAL, ...extra })).not.toContain("unsafe-eval");
  });

  it("adds upgrade-insecure-requests only with an https site URL", () => {
    expect(buildCsp(PROD)).toMatch(/; upgrade-insecure-requests$/);
    expect(buildCsp(LOCAL)).not.toContain("upgrade-insecure-requests");
  });

  it("accepts the local Supabase over http on loopback outside dev", () => {
    expect(directives(buildCsp(LOCAL)).get("connect-src")).toEqual([
      "'self'",
      "http://127.0.0.1:55321",
      "ws://127.0.0.1:55321",
    ]);
  });
});

describe("supabaseOrigins — validação da URL", () => {
  it.each([
    ["curinga", "https://*.supabase.co", /curinga/],
    ["caminho", "https://abc.supabase.co/rest/v1", /só a origem/],
    ["query", "https://abc.supabase.co/?x=1", /só a origem/],
    ["hash", "https://abc.supabase.co/#x", /só a origem/],
    ["http fora de loopback", "http://abc.supabase.co", /https obrigatório/],
  ])("throws for %s", (_label, url, message) => {
    expect(() => supabaseOrigins(url, false)).toThrow(message);
    expect(() => buildCsp({ ...PROD, supabaseUrl: url })).toThrow(message);
  });

  it.each(["http://localhost:55321", "http://127.0.0.1:55321", "http://[::1]:55321"])(
    "accepts loopback over http: %s",
    (url) => {
      expect(() => supabaseOrigins(url, false)).not.toThrow();
    },
  );

  it("derives https/wss origins", () => {
    expect(supabaseOrigins("https://abc.supabase.co", false)).toEqual({
      http: "https://abc.supabase.co",
      ws: "wss://abc.supabase.co",
    });
  });
});

describe("Turnstile (opcional, desligado no MVP — D-A4)", () => {
  it("frame-src is 'none' without the option", () => {
    expect(directives(buildCsp({ ...PROD, nonce: NONCE })).get("frame-src")).toEqual(["'none'"]);
  });

  it("allows only challenges.cloudflare.com in script-src and frame-src when enabled", () => {
    const d = directives(buildCsp({ ...PROD, nonce: NONCE, turnstile: true }));
    expect(d.get("frame-src")).toEqual(["https://challenges.cloudflare.com"]);
    expect(d.get("script-src")).toContain("https://challenges.cloudflare.com");
    expect(d.get("connect-src")).not.toContain("https://challenges.cloudflare.com");
  });

  it("lists the auth routes", () => {
    expect(TURNSTILE_PATHS).toEqual(["/entrar", "/cadastrar", "/recuperar-senha"]);
  });
});

describe("Report-Only", () => {
  it("adds report-uri when a report path is given", () => {
    const d = directives(buildCsp({ ...PROD, nonce: NONCE, reportPath: "/api/csp-report" }));
    expect(d.get("report-uri")).toEqual(["/api/csp-report"]);
  });

  it.each([
    ["report-only", "Content-Security-Policy-Report-Only"],
    ["enforce", "Content-Security-Policy"],
    [undefined, "Content-Security-Policy"],
    ["qualquer-outro", "Content-Security-Policy"],
  ])("cspHeaderName(%s) → %s", (mode, header) => {
    expect(cspHeaderName(mode)).toBe(header);
  });
});

describe("cabeçalhos fixos", () => {
  const byName = new Map(baseSecurityHeaders.map(({ key, value }) => [key, value]));

  it("sets HSTS (no preload), nosniff, referrer, XFO, COOP and CORP", () => {
    expect(byName.get("Strict-Transport-Security")).toBe("max-age=63072000; includeSubDomains");
    expect(byName.get("X-Content-Type-Options")).toBe("nosniff");
    expect(byName.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(byName.get("X-Frame-Options")).toBe("DENY");
    expect(byName.get("Cross-Origin-Opener-Policy")).toBe("same-origin");
    expect(byName.get("Cross-Origin-Resource-Policy")).toBe("same-origin");
  });

  it("denies sensors, camera, microphone and geolocation in Permissions-Policy", () => {
    const policy = byName.get("Permissions-Policy") ?? "";
    for (const feature of ["camera", "microphone", "geolocation", "payment", "browsing-topics"]) {
      expect(policy).toContain(`${feature}=()`);
    }
    expect(policy).toContain("fullscreen=(self)");
  });

  it("keeps the static route list closed (SR-FE-53)", () => {
    expect(STATIC_PATHS).toEqual(["/", "/termos", "/privacidade", "/offline"]);
  });

  it("gives the service worker its own same-origin CSP", () => {
    expect(SERVICE_WORKER_CSP).toBe("default-src 'self'; script-src 'self'; connect-src 'self'");
  });
});
