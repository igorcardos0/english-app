import { execFileSync } from "node:child_process";
import { createHmac, randomUUID } from "node:crypto";

import { test as base, expect, type Browser, type Page } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * E2E social (O3-FE-03.2) — critério de integração da Onda 3. Usa os nomes acessíveis do contrato
 * docs/techlead/tarefas/O3-FE-03-contrato-social.md §7.
 *  1. Chat entre 2 contas: mensagem chega em < 1 s; palavrão → alerta e nada gravado; perfil → DM; bloqueio → envio recusado.
 *  2. Admin (só mobile-chromium, em série): aluno em /admin → 404; admin novo (promovido com a secret key) cadastra o TOTP,
 *     cria turma, move o aluno e vê a auditoria.
 *  3. Rotas protegidas: cron sem/errado → 401, com o segredo → 200; tutor com a flag desligada → 404.
 *  4. Lembrete diário (só mobile-chromium): abrir o app não pede permissão; ativar grava 1 linha; desativar e "Sair" apagam.
 *
 * Mesmo padrão de tests/e2e/study.spec.ts: pula sozinho com as chaves fictícias; fixture que falha com qualquer violação de CSP.
 *   pnpm build && pnpm start --port 3100   (lê o .env.local)
 *   set -a; . ./.env.local; set +a; pnpm exec playwright test tests/e2e/social.spec.ts
 */
const test = base.extend<{ cspGuard: void }>({
  cspGuard: [
    async ({ page }, use) => {
      const violations: string[] = [];
      await page.exposeFunction("__bitReportCspViolation", (detail: string) => {
        violations.push(detail);
      });
      await page.addInitScript(() => {
        document.addEventListener(
          "securitypolicyviolation",
          (event) => {
            const report = (window as unknown as { __bitReportCspViolation?: (d: string) => void })
              .__bitReportCspViolation;
            report?.(`${event.violatedDirective} ${event.blockedURI} @ ${event.documentURI}`);
          },
          true,
        );
      });
      page.on("console", (message) => {
        if (message.type() === "error" && /content.security.policy/i.test(message.text())) {
          violations.push(`console: ${message.text()}`);
        }
      });
      await use();
      expect(violations, "violações de CSP (SR-FE-65)").toEqual([]);
    },
    { auto: true },
  ],
});

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:55321";
const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
const SECRET_KEY = process.env.SUPABASE_SECRET_KEY ?? "";
const CRON_SECRET = process.env.CRON_SECRET ?? "";
const HAS_LOCAL_SUPABASE = PUBLISHABLE_KEY !== "" && !PUBLISHABLE_KEY.includes("EXAMPLE");
const HAS_SECRET_KEY = SECRET_KEY !== "" && !SECRET_KEY.includes("EXAMPLE");
const SKIP_REASON =
  "Precisa do Supabase local com as chaves reais: exporte as variáveis do .env.local antes de rodar " +
  "(ver o cabeçalho de tests/e2e/social.spec.ts).";

/** Versão dos termos aceita no cadastro (src/lib/legal/types.ts › TERMS_VERSION). */
const TERMS_VERSION = "2026-10";
const PROFANITY_ALERT =
  "Sua mensagem tem uma palavra que não é permitida aqui. Edite e tente de novo.";
const DM_BLOCKED_ALERT = "Não é possível enviar mensagens para esta pessoa.";

type Student = {
  id: string;
  email: string;
  password: string;
  name: string;
  client: SupabaseClient;
};

const anonClient = () =>
  createClient(SUPABASE_URL, PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

const secretClient = () =>
  createClient(SUPABASE_URL, SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

/** Aluno novo por execução (só no Supabase local), com o onboarding concluído. Nome 2..20, só letras/números. */
async function newStudent(label: string): Promise<Student> {
  const client = anonClient();
  const tag = randomUUID().slice(0, 6);
  const email = `e2e-social-${label.toLowerCase()}-${Date.now()}-${tag}@bitenglish.test`;
  const password = `E2e-${randomUUID()}`;
  const name = `${label} ${tag}`.slice(0, 20);
  const signUp = await client.auth.signUp({
    email,
    password,
    options: { data: { terms_version: TERMS_VERSION, adult_confirmed: true } },
  });
  expect(signUp.error, `cadastro ${label}`).toBeNull();
  const id = signUp.data.user?.id ?? "";
  const onboarding = await client
    .from("profiles")
    .update({ display_name: name, onboarded_at: new Date().toISOString() })
    .eq("id", id);
  expect(onboarding.error, `onboarding ${label}`).toBeNull();
  return { id, email, password, name, client };
}

async function login(page: Page, student: Pick<Student, "email" | "password">) {
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill(student.email);
  await page.getByLabel("Senha", { exact: true }).fill(student.password);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page).toHaveURL(/\/inicio/, { timeout: 30_000 });
}

async function loggedInPage(browser: Browser, student: Student): Promise<Page> {
  const context = await browser.newContext({ baseURL: test.info().project.use.baseURL });
  const page = await context.newPage();
  await login(page, student);
  return page;
}

/**
 * Promove a admin (fixture de teste, contrato §6). Caminho do contrato: secret key → `profiles.update`. No banco local
 * atual a `service_role` não tem UPDATE em `profiles` (42501 — pendência registrada para o lead-dados); nesse caso o
 * fixture usa o `psql` do contêiner local como `postgres` (o trigger permite quando `auth.uid()` é nulo).
 */
async function promoteToAdmin(userId: string): Promise<void> {
  expect(userId).toMatch(/^[0-9a-f-]{36}$/);
  const viaApi = await secretClient().from("profiles").update({ role: "admin" }).eq("id", userId);
  if (!viaApi.error) return;
  expect(viaApi.error.code, viaApi.error.message).toBe("42501");
  const container = process.env.SUPABASE_DB_CONTAINER ?? "supabase_db_english-app";
  const out = execFileSync(
    "docker",
    [
      "exec",
      container,
      "psql",
      "-U",
      "postgres",
      "-v",
      "ON_ERROR_STOP=1",
      "-c",
      `update public.profiles set role = 'admin' where id = '${userId}'`,
    ],
    { encoding: "utf8" },
  );
  expect(out).toContain("UPDATE 1");
}

/** RFC 6238 (TOTP SHA-1, 30 s, 6 dígitos) a partir do segredo base32 exibido na tela. */
function totp(secretBase32: string, now = Date.now()): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const ch of secretBase32.replace(/[\s=]/g, "").toUpperCase()) {
    const value = alphabet.indexOf(ch);
    if (value < 0) continue;
    bits += value.toString(2).padStart(5, "0");
  }
  const bytes = Buffer.from((bits.match(/.{8}/g) ?? []).map((byte) => Number.parseInt(byte, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(now / 1000 / 30)));
  const hmac = createHmac("sha1", bytes).update(counter).digest();
  const offset = (hmac[hmac.length - 1] ?? 0) & 0x0f;
  const code = (hmac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
  return String(code).padStart(6, "0");
}

// ---------------------------------------------------------------------------------------------------------------
// 1. Chat entre 2 contas
// ---------------------------------------------------------------------------------------------------------------
test.describe("chat: 2 contas na Geral, palavrão, DM e bloqueio", () => {
  test.describe.configure({ mode: "serial" });
  test.skip(!HAS_LOCAL_SUPABASE, SKIP_REASON);

  test("A envia → B recebe em < 1 s; palavrão recusado; DM bloqueada", async ({ browser }) => {
    test.setTimeout(120_000);
    const [a, b] = await Promise.all([newStudent("Ana"), newStudent("Beto")]);
    const pageA = await loggedInPage(browser, a);
    const pageB = await loggedInPage(browser, b);

    for (const page of [pageA, pageB]) {
      await page.goto("/chat/geral");
      await expect(page.getByRole("heading", { level: 1, name: "Geral" })).toBeVisible();
      await expect(page.getByRole("log")).toBeVisible();
    }
    // Realtime: dá tempo do canal assinar antes do envio.
    await pageB.waitForTimeout(1_500);

    const text = `Hello from e2e ${randomUUID().slice(0, 8)}`;
    await pageA.getByRole("textbox", { name: "Mensagem" }).fill(text);
    // Medição dentro dos navegadores (mesmo relógio da máquina): o envio é marcado no clique em A e a chegada por um
    // MutationObserver no log de B. Medir no runner com `expect().toContainText` somaria os intervalos de nova
    // tentativa do Playwright (100/250/500/1000 ms) e inflaria o número.
    const arrival = pageB.evaluate(
      (needle) =>
        new Promise<number>((resolve, reject) => {
          const log = document.querySelector('[role="log"]');
          if (!log) return reject(new Error("log ausente"));
          const seen = () => (log.textContent ?? "").includes(needle);
          if (seen()) return resolve(Date.now());
          const observer = new MutationObserver(() => {
            if (!seen()) return;
            observer.disconnect();
            resolve(Date.now());
          });
          observer.observe(log, { childList: true, subtree: true, characterData: true });
          setTimeout(() => {
            observer.disconnect();
            reject(new Error("mensagem não chegou em 5 s"));
          }, 5_000);
        }),
      text,
    );
    await pageA.evaluate(() => {
      document.addEventListener(
        "click",
        () => {
          (window as unknown as { __sentAt?: number }).__sentAt = Date.now();
        },
        { capture: true, once: true },
      );
    });
    await pageA.getByRole("button", { name: "Enviar mensagem" }).click();
    const receivedAt = await arrival;
    const sentAt = await pageA.evaluate(
      () => (window as unknown as { __sentAt?: number }).__sentAt ?? Number.NaN,
    );
    await expect(pageB.getByRole("log")).toContainText(text);
    const elapsed = receivedAt - sentAt;
    test.info().annotations.push({ type: "chat-latency-ms", description: String(elapsed) });
    console.log(`[social] mensagem A → B em ${elapsed} ms`);
    expect(elapsed, "A → B em menos de 1 s").toBeLessThan(1_000);

    // Palavrão: alerta e nada gravado.
    const bad = `que porra ${randomUUID().slice(0, 4)}`;
    await pageA.getByRole("textbox", { name: "Mensagem" }).fill(bad);
    await pageA.getByRole("button", { name: "Enviar mensagem" }).click();
    await expect(pageA.getByRole("alert").filter({ hasText: PROFANITY_ALERT })).toBeVisible();
    const stored = await a.client.from("messages").select("id").eq("body", bad);
    expect(stored.error).toBeNull();
    expect(stored.data ?? []).toHaveLength(0);

    // Perfil público → DM.
    await pageA.goto(`/u/${b.id}`);
    await pageA.getByRole("button", { name: "Enviar mensagem" }).click();
    await expect(pageA).toHaveURL(/\/chat\/dm\/[0-9a-f-]{36}/, { timeout: 15_000 });

    // B bloqueia A (API com o token de B) → o envio de A na DM é recusado.
    const block = await b.client.from("blocks").insert({ blocker_id: b.id, blocked_id: a.id });
    expect(block.error).toBeNull();
    await pageA.getByRole("textbox", { name: "Mensagem" }).fill("Are you there?");
    await pageA.getByRole("button", { name: "Enviar mensagem" }).click();
    await expect(pageA.getByRole("alert").filter({ hasText: DM_BLOCKED_ALERT })).toBeVisible();

    await pageA.context().close();
    await pageB.context().close();
  });
});

// ---------------------------------------------------------------------------------------------------------------
// 2. Admin: 404 para aluno, MFA, criar turma, mover aluno, auditoria
// ---------------------------------------------------------------------------------------------------------------
test.describe("admin: cria turma e move aluno (auditado)", () => {
  test.describe.configure({ mode: "serial" });
  test.skip(!HAS_LOCAL_SUPABASE || !HAS_SECRET_KEY, SKIP_REASON);
  test.skip(({ browserName }) => browserName !== "chromium", "só mobile-chromium");

  let adminId = "";

  test.afterAll(async () => {
    if (!adminId) return;
    const admin = secretClient();
    const factors = await admin.auth.admin.mfa.listFactors({ userId: adminId });
    for (const factor of factors.data?.factors ?? []) {
      await admin.auth.admin.mfa.deleteFactor({ userId: adminId, id: factor.id });
    }
    await admin.auth.admin.deleteUser(adminId);
  });

  test("aluno → 404; admin com TOTP cria turma, move o aluno e vê a auditoria", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const student = await newStudent("Aluno");

    // Aluno em /admin → 404 (não revela a área).
    await login(page, student);
    const response = await page.goto("/admin");
    expect(response?.status()).toBe(404);
    await page.context().clearCookies();

    // Admin novo: aluno promovido com a secret key (o trigger permite quando auth.uid() é nulo).
    const adminUser = await newStudent("Gestor");
    adminId = adminUser.id;
    await promoteToAdmin(adminUser.id);

    await login(page, adminUser);
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/perfil\/configuracoes\/seguranca/, { timeout: 15_000 });
    await page.getByRole("button", { name: "Ativar" }).click();
    const secretText = await page.locator("code span[aria-hidden='true']").first().textContent();
    expect(secretText, "chave TOTP exibida").toBeTruthy();
    await page.getByLabel("Código de 6 dígitos").fill(totp(secretText ?? ""));
    await page.getByRole("button", { name: "Confirmar e ativar" }).click();
    // (a URL do cadastro já contém "?voltar=/admin": espera o caminho mudar de fato)
    await page.waitForURL((url) => url.pathname.startsWith("/admin"), { timeout: 30_000 });

    // Cria a turma.
    const className = `Turma E2E ${randomUUID().slice(0, 6)}`;
    await page.goto("/admin/turmas");
    await page.getByRole("button", { name: "Nova turma" }).click();
    const dialog = page.getByRole("dialog", { name: "Nova turma" });
    await dialog.getByRole("textbox", { name: "Nome da turma" }).fill(className);
    await dialog.getByRole("radio", { name: "Coroa" }).check();
    await dialog.getByRole("radio", { name: "Colorido" }).check();
    await dialog.getByRole("button", { name: "Criar turma" }).click();
    await expect(page.getByRole("status").filter({ hasText: className })).toBeVisible();

    // Move o aluno para a turma.
    await page.goto(`/admin/pessoas?q=${encodeURIComponent(student.name)}`);
    await page
      .getByRole("link", { name: new RegExp(student.name) })
      .first()
      .click();
    await page.getByRole("button", { name: "Mover de turma" }).click();
    const move = page.getByRole("dialog", { name: `Mover ${student.name} para outra turma` });
    await move
      .getByRole("combobox", { name: "Turma de destino" })
      .selectOption({ label: className });
    await move.getByRole("button", { name: "Mover" }).click();
    await expect(
      page.getByRole("status").filter({ hasText: `${student.name} agora está na ${className}.` }),
    ).toBeVisible();

    // Auditoria.
    await page.goto("/admin/auditoria");
    await expect(page.getByText("Criou turma").filter({ visible: true }).first()).toBeVisible();
    await expect(page.getByText("Moveu de turma").filter({ visible: true }).first()).toBeVisible();

    // O aluno agora vê a turma (o card de Minha turma).
    const membership = await student.client.from("class_members").select("class_id");
    expect(membership.data ?? []).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------------------------------------------
// 3. Rotas protegidas
// ---------------------------------------------------------------------------------------------------------------
test.describe("rotas protegidas: cron e tutor", () => {
  test.skip(({ browserName }) => browserName !== "chromium", "uma vez só (mobile-chromium)");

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

// ---------------------------------------------------------------------------------------------------------------
// 4. Lembrete diário (Web Push) — fluxo completo com o serviço de push simulado no navegador
// ---------------------------------------------------------------------------------------------------------------
/**
 * O Chromium headless não fala com o FCM: `PushManager.subscribe/getSubscription` são substituídos por uma inscrição
 * com endpoint de formato FCM e chaves de tamanho real (o resto — permissão, Server Action, RPC, RLS, "Sair" — é real).
 */
const FAKE_PUSH_SCRIPT = () => {
  const KEY = "__e2eFakePush";
  const calls = { requestPermission: 0 };
  (window as unknown as { __pushCalls: typeof calls }).__pushCalls = calls;
  // O Chromium headless responde `Notification.permission = "denied"` mesmo com a permissão concedida ao contexto
  // (`permissions.query` diz "granted"): a permissão vira estado do aparelho simulado, guardado no localStorage.
  const PERMISSION_KEY = "__e2eFakePermission";
  Object.defineProperty(Notification, "permission", {
    configurable: true,
    get: () => localStorage.getItem(PERMISSION_KEY) ?? "default",
  });
  Notification.requestPermission = (async () => {
    calls.requestPermission += 1;
    localStorage.setItem(PERMISSION_KEY, "granted");
    return "granted";
  }) as typeof Notification.requestPermission;
  const make = (endpoint: string) => ({
    endpoint,
    expirationTime: null,
    options: { userVisibleOnly: true },
    toJSON: () => ({
      endpoint,
      keys: { p256dh: `B${"x".repeat(86)}`, auth: "abcdefghijklmnopqrstuv" },
    }),
    unsubscribe: async () => {
      localStorage.removeItem(KEY);
      return true;
    },
  });
  PushManager.prototype.getSubscription = async function () {
    const endpoint = localStorage.getItem(KEY);
    return (endpoint ? make(endpoint) : null) as unknown as PushSubscription;
  };
  PushManager.prototype.subscribe = async function () {
    const endpoint = `https://fcm.googleapis.com/fcm/send/e2e-${crypto.randomUUID()}`;
    localStorage.setItem(KEY, endpoint);
    return make(endpoint) as unknown as PushSubscription;
  };
};

test.describe("lembrete diário: permissão só no toque, salvar e apagar", () => {
  test.describe.configure({ mode: "serial" });
  test.skip(!HAS_LOCAL_SUPABASE, SKIP_REASON);
  test.skip(({ browserName }) => browserName !== "chromium", "só mobile-chromium");

  test("abrir não pede permissão; ativar grava 1 linha; desativar e Sair apagam", async ({
    page,
    context,
    baseURL,
  }) => {
    test.setTimeout(120_000);
    test.skip(!process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY, "build sem NEXT_PUBLIC_VAPID_PUBLIC_KEY");
    const student = await newStudent("Push");
    await context.grantPermissions(["notifications"], { origin: baseURL });
    await page.addInitScript(FAKE_PUSH_SCRIPT);
    const rows = async () =>
      (await student.client.from("push_subscriptions").select("id")).data?.length ?? 0;

    await login(page, student);
    await page.goto("/inicio");
    await page.waitForLoadState("networkidle");
    expect(
      await page.evaluate(
        () =>
          (window as unknown as { __pushCalls: { requestPermission: number } }).__pushCalls
            .requestPermission,
      ),
      "abrir o app não chama Notification.requestPermission (SR-FE-22)",
    ).toBe(0);

    await page.goto("/perfil/configuracoes");
    const reminder = page.getByRole("switch", { name: "Lembrete diário" });
    await expect(reminder).toBeEnabled({ timeout: 15_000 });
    await expect(reminder).toHaveAttribute("aria-checked", "false");
    await reminder.click();
    await expect(page.getByRole("status").filter({ hasText: "Lembrete ativado" })).toBeVisible();
    await expect(reminder).toHaveAttribute("aria-checked", "true");
    await expect.poll(rows, { message: "ativar grava 1 linha" }).toBe(1);

    // Desligar: unsubscribe + apaga a linha (o Toast "Lembrete desligado." entra na fila depois do anterior).
    await reminder.click();
    await expect(reminder).toHaveAttribute("aria-checked", "false");
    await expect.poll(rows, { message: "desativar apaga a linha" }).toBe(0);
    await expect(page.getByRole("status").filter({ hasText: "Lembrete desligado." })).toBeVisible({
      timeout: 15_000,
    });

    await reminder.click();
    await expect(reminder).toHaveAttribute("aria-checked", "true");
    await expect.poll(rows).toBe(1);
    await page.getByRole("button", { name: "Sair", exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Sair", exact: true }).click();
    await expect(page).toHaveURL(/\/entrar/, { timeout: 15_000 });
    await expect.poll(rows, { message: "Sair apaga a inscrição deste aparelho" }).toBe(0);
  });
});
