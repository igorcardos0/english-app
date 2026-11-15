import { CRON_SECRET } from "./fixtures/env";
import { expect, test } from "./fixtures/test";

/**
 * Rotas protegidas sem UI (rotas.md › APIs; SR-FE-19/20/23): o cron exige o Bearer `CRON_SECRET`; o tutor de IA com a
 * flag desligada responde 404; `/t/<código>` normaliza o código e, sem sessão, leva ao cadastro com o código.
 * São chamadas HTTP, independentes do navegador: rodam uma vez só (mobile-chromium).
 */

test.describe("rotas protegidas: cron e tutor", () => {
  test.skip(
    ({ browserName }) => browserName !== "chromium",
    "chamadas HTTP sem navegador: o resultado não depende do projeto, rodam uma vez (mobile-chromium)",
  );

  test("cron: 401 sem cabeçalho e com segredo errado; 200 com o CRON_SECRET", async ({
    request,
  }) => {
    expect((await request.get("/api/cron/streak-reminder")).status()).toBe(401);
    const wrong = await request.get("/api/cron/streak-reminder", {
      headers: { Authorization: "Bearer errado" },
    });
    expect(wrong.status()).toBe(401);
    expect(wrong.headers()["cache-control"]).toBe("no-store");
    test.skip(CRON_SECRET.length < 32, "sem CRON_SECRET no ambiente");
    const ok = await request.get("/api/cron/streak-reminder", {
      headers: { Authorization: `Bearer ${CRON_SECRET}` },
    });
    expect(ok.status()).toBe(200);
    expect(await ok.json()).toMatchObject({ sent: expect.any(Number) });
  });

  test("tutor com AI_TUTOR_ENABLED=false → 404", async ({ request, baseURL }) => {
    test.skip(process.env.AI_TUTOR_ENABLED === "true", "flag ligada neste ambiente");
    const response = await request.post("/api/ai/tutor", {
      headers: { Origin: baseURL ?? "http://localhost:3100", "Content-Type": "application/json" },
      data: { message: "Hello" },
    });
    expect(response.status()).toBe(404);
    expect(response.headers()["cache-control"]).toBe("private, no-store");
  });

  test("/t/<código> normaliza e, sem sessão, leva ao cadastro com o código", async ({
    request,
  }) => {
    const response = await request.get("/t/raio7k2", { maxRedirects: 0 });
    expect(response.status()).toBe(307);
    expect(response.headers().location).toMatch(/\/cadastrar\?codigo=RAIO-7K2$/);
  });
});
