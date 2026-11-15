import { randomUUID } from "node:crypto";

import type { Page, WebSocket } from "@playwright/test";

import { expect, test } from "./fixtures/test";

/**
 * Fluxo crítico 5 — chat entre 2 contas (RF-12, RNF-04; docs/design/ux/chat.md; nomes acessíveis do contrato
 * docs/techlead/tarefas/O3-FE-03-contrato-social.md §7):
 *  - a mensagem de A chega em B em menos de 1 s (medido dentro dos navegadores);
 *  - palavrão → alerta e nada gravado;
 *  - B bloqueia A pela UI (perfil público › "Mais ações" › "Bloquear") → o envio de A na DM é recusado e nada é gravado.
 * Sincronização por estado: o teste espera o `phx_reply` ok do `phx_join` do canal `room:<id>` no WebSocket do Realtime
 * (o mesmo evento que o supabase-js traduz em SUBSCRIBED), nunca um tempo fixo.
 */
const PROFANITY_ALERT =
  "Sua mensagem tem uma palavra que não é permitida aqui. Edite e tente de novo.";
const DM_BLOCKED_ALERT = "Não é possível enviar mensagens para esta pessoa.";

type Frame = { topic?: string; event?: string; payload?: { status?: string } };

/** Frame do Phoenix (JSON objeto do protocolo 1.0 ou array `[join_ref, ref, topic, event, payload]` do 2.0). */
function parseFrame(raw: string | Buffer): Frame | null {
  if (typeof raw !== "string") return null;
  try {
    const data: unknown = JSON.parse(raw);
    if (Array.isArray(data)) {
      return {
        topic: data[2] as string,
        event: data[3] as string,
        payload: data[4] as Frame["payload"],
      };
    }
    return data as Frame;
  } catch {
    return null;
  }
}

/** Promessa que resolve quando o canal `room:*` da sala aberta é aceito pelo Realtime (phx_reply ok). */
function roomSubscribed(page: Page): Promise<string> {
  return new Promise((resolve) => {
    const watch = (ws: WebSocket) => {
      if (!ws.url().includes("/realtime/v1/websocket")) return;
      ws.on("framereceived", ({ payload }) => {
        const frame = parseFrame(payload);
        if (
          frame?.event === "phx_reply" &&
          frame.payload?.status === "ok" &&
          frame.topic?.startsWith("realtime:room:")
        ) {
          resolve(frame.topic);
        }
      });
    };
    page.on("websocket", watch);
  });
}

async function messagesWithBody(client: { from: (t: string) => unknown }, body: string) {
  const query = (client as import("@supabase/supabase-js").SupabaseClient)
    .from("messages")
    .select("id")
    .eq("body", body);
  const { data, error } = await query;
  expect(error).toBeNull();
  return data ?? [];
}

test("chat: A → B em < 1 s na Geral; palavrão recusado; B bloqueia A pela UI e a DM fica bloqueada", async ({
  accounts,
  openAs,
}) => {
  test.setTimeout(120_000);
  const [a, b] = await Promise.all([
    accounts.student({ label: "Ana" }),
    accounts.student({ label: "Beto" }),
  ]);
  const pageA = await openAs(a);
  const pageB = await openAs(b);

  const subscribedB = roomSubscribed(pageB);
  const subscribedA = roomSubscribed(pageA);
  for (const page of [pageA, pageB]) {
    await page.goto("/chat/geral");
    await expect(page.getByRole("heading", { level: 1, name: "Geral" })).toBeVisible();
    await expect(page.getByRole("log", { name: "Mensagens de Geral" })).toBeVisible();
  }
  const [topicA, topicB] = await Promise.all([subscribedA, subscribedB]);
  expect(topicB, "os dois na mesma sala").toBe(topicA);

  const text = `Hello from e2e ${randomUUID().slice(0, 8)}`;
  await pageA.getByRole("textbox", { name: "Mensagem" }).fill(text);
  // Medição dentro dos navegadores (mesmo relógio da máquina): o envio é marcado no clique em A e a chegada por um
  // MutationObserver no log de B. Medir no runner somaria os intervalos de nova tentativa do `expect`.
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
  expect(elapsed, "A → B em menos de 1 s (RNF-04)").toBeLessThan(1_000);

  // Palavrão: alerta e nada gravado.
  const bad = `que porra ${randomUUID().slice(0, 4)}`;
  await pageA.getByRole("textbox", { name: "Mensagem" }).fill(bad);
  await pageA.getByRole("button", { name: "Enviar mensagem" }).click();
  await expect(pageA.getByRole("alert").filter({ hasText: PROFANITY_ALERT })).toBeVisible();
  expect(await messagesWithBody(a.client, bad)).toHaveLength(0);
  await expect(pageB.getByRole("log")).not.toContainText(bad);

  // A abre a DM com B pelo perfil público.
  await pageA.goto(`/u/${b.id}`);
  await pageA.getByRole("button", { name: "Enviar mensagem" }).click();
  await expect(pageA).toHaveURL(/\/chat\/dm\/[0-9a-f-]{36}/, { timeout: 15_000 });

  // B bloqueia A pela UI: perfil público › "Mais ações para {nome}" › "Bloquear {nome}" › ConfirmDialog "Bloquear".
  await pageB.goto(`/u/${a.id}`);
  await expect(pageB.getByRole("heading", { level: 1, name: a.name })).toBeVisible();
  await pageB.getByRole("button", { name: `Mais ações para ${a.name}` }).click();
  await pageB.getByRole("menuitem", { name: `Bloquear ${a.name}` }).click();
  // chat.md › Acessibilidade: confirmação destrutiva é alertdialog (QA-E2E-02).
  const confirm = pageB.getByRole("alertdialog", { name: `Bloquear ${a.name}?` });
  await expect(confirm).toBeVisible();
  // chat.md › Bloquear: foco inicial em "Cancelar".
  await expect(confirm.getByRole("button", { name: "Cancelar" })).toBeFocused();
  await confirm.getByRole("button", { name: "Bloquear" }).click();
  await expect(
    pageB.getByRole("status").filter({ hasText: `Você bloqueou ${a.name}.` }),
  ).toBeVisible();
  await pageB.goto("/perfil/configuracoes/bloqueados");
  await expect(pageB.getByText(a.name)).toBeVisible();

  // A tenta enviar na DM: recusado, nada gravado.
  const dm = `Are you there? ${randomUUID().slice(0, 4)}`;
  await pageA.getByRole("textbox", { name: "Mensagem" }).fill(dm);
  await pageA.getByRole("button", { name: "Enviar mensagem" }).click();
  await expect(pageA.getByRole("alert").filter({ hasText: DM_BLOCKED_ALERT })).toBeVisible();
  expect(await messagesWithBody(a.client, dm)).toHaveLength(0);
});

test("bloquear: o ConfirmDialog é um alertdialog com foco inicial em Cancelar (chat.md › Bloquear)", async ({
  page,
  accounts,
  signIn,
}) => {
  // QA-E2E-02: chat.md › Acessibilidade pede role="alertdialog" (ação destrutiva que interrompe).
  const [me, other] = await Promise.all([
    accounts.student({ label: "Eu" }),
    accounts.student({ label: "Outro" }),
  ]);
  await signIn(me);
  await page.goto(`/u/${other.id}`);
  await page.getByRole("button", { name: `Mais ações para ${other.name}` }).click();
  await page.getByRole("menuitem", { name: `Bloquear ${other.name}` }).click();
  const confirm = page.getByRole("alertdialog", { name: `Bloquear ${other.name}?` });
  await expect(confirm).toBeVisible({ timeout: 5_000 });
  await expect(confirm.getByRole("button", { name: "Cancelar" })).toBeFocused();
});
