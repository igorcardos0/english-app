import { expect, test } from "./fixtures/test";

/**
 * Lembrete diário — Web Push (RF-14, SR-FE-22; docs/design/ux/pwa.md › Ativar lembrete): abrir o app não pede
 * permissão; ativar grava 1 inscrição; desativar e "Sair" apagam a deste aparelho.
 */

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
  // Motivo técnico: o serviço de push é simulado sobre `PushManager` do Chromium. No mobile-webkit (iPhone 14 no
  // Safari, fora do app instalado) o app mostra "instale para receber lembretes" e o Switch fica desativado — esse
  // estado é coberto pelo passo 6 do onboarding em auth.spec.ts.
  test.skip(
    ({ browserName }) => browserName !== "chromium",
    "push simulado só no Chromium (iPhone fora do app instalado não oferece push)",
  );

  test("abrir não pede permissão; ativar grava 1 linha; desativar e Sair apagam", async ({
    page,
    context,
    baseURL,
    accounts,
    signIn,
  }) => {
    test.setTimeout(120_000);
    test.skip(!process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY, "build sem NEXT_PUBLIC_VAPID_PUBLIC_KEY");
    const student = await accounts.student({ label: "Push" });
    await context.grantPermissions(["notifications"], { origin: baseURL });
    await page.addInitScript(FAKE_PUSH_SCRIPT);
    const rows = async () =>
      (await student.client.from("push_subscriptions").select("id")).data?.length ?? 0;

    await signIn(student);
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
    await page.getByRole("alertdialog").getByRole("button", { name: "Sair", exact: true }).click();
    await expect(page).toHaveURL(/\/entrar/, { timeout: 15_000 });
    await expect.poll(rows, { message: "Sair apaga a inscrição deste aparelho" }).toBe(0);
  });
});
