/**
 * Web Push no navegador (RF-14, ADR-008; pwa.md › Ativar lembrete). Módulo puro de navegador (sem React, sem Zod).
 * Regra de ouro (SR-FE-22): `Notification.requestPermission()` só é chamado por `subscribeThisDevice()`, que só roda
 * no toque em "Ativar lembrete"/Switch. Ler o estado (`getPushEnvironment`) nunca pede permissão.
 */
import { SERVICE_WORKER_URL } from "@/components/pwa/service-worker-register";

export type PushEnvironment =
  /** Navegador sem `serviceWorker`/`PushManager`/`Notification`. */
  | "unsupported"
  /** iPhone/iPad fora do app instalado (push só com o PWA na tela de início, iOS 16.4+). */
  | "ios-needs-install"
  /** Ambiente sem `NEXT_PUBLIC_VAPID_PUBLIC_KEY`: o lembrete não pode ser ativado aqui. */
  | "no-key"
  /** O aluno bloqueou as notificações no navegador. */
  | "denied"
  | "ready";

export function isIosDevice(): boolean {
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

export function isStandaloneDisplay(): boolean {
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return iosStandalone || window.matchMedia?.("(display-mode: standalone)").matches === true;
}

function hasPushApis(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

/** Estado do ambiente, sem efeito colateral (não pede permissão, não registra nada). */
export function getPushEnvironment(vapidPublicKey: string | undefined): PushEnvironment {
  if (typeof window === "undefined") return "unsupported";
  if (isIosDevice() && !isStandaloneDisplay()) return "ios-needs-install";
  if (!hasPushApis()) return "unsupported";
  if (!vapidPublicKey) return "no-key";
  if (Notification.permission === "denied") return "denied";
  return "ready";
}

/** Chave VAPID pública (base64url) → bytes para `applicationServerKey`. */
export function vapidKeyToBytes(base64Url: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

/** Rejeita depois de `ms` (nunca deixa um passo do navegador travar a interface ou o logout). */
export function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error("timeout")), ms);
    promise.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        window.clearTimeout(timer);
        reject(error instanceof Error ? error : new Error("push error"));
      },
    );
  });
}

/** Registro do SW do app (o `ServiceWorkerRegister` registra só em produção; aqui garante sob demanda). */
async function getRegistration(): Promise<ServiceWorkerRegistration> {
  const existing = await navigator.serviceWorker.getRegistration("/");
  if (existing) return existing;
  await navigator.serviceWorker.register(SERVICE_WORKER_URL, {
    scope: "/",
    updateViaCache: "none",
  });
  return withTimeout(navigator.serviceWorker.ready, 10_000);
}

/** Inscrição atual deste aparelho, sem criar nada. */
export async function getCurrentSubscription(): Promise<PushSubscription | null> {
  if (!hasPushApis()) return null;
  const registration = await navigator.serviceWorker.getRegistration("/");
  return registration ? registration.pushManager.getSubscription() : null;
}

export type SubscriptionPayload = {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  userAgent?: string;
};

export function toSubscriptionPayload(subscription: PushSubscription): SubscriptionPayload | null {
  const json = subscription.toJSON();
  const p256dh = json.keys?.p256dh;
  const auth = json.keys?.auth;
  if (!json.endpoint || !p256dh || !auth) return null;
  return { endpoint: json.endpoint, keys: { p256dh, auth }, userAgent: navigator.userAgent };
}

export type SubscribeOutcome =
  | { kind: "subscribed"; subscription: PushSubscription; payload: SubscriptionPayload }
  /** O aluno negou no diálogo do navegador. */
  | { kind: "denied" }
  /** Fechou o diálogo sem responder: conta como "Agora não". */
  | { kind: "dismissed" }
  | { kind: "failed" };

/**
 * Pede a permissão (só aqui) e inscreve este aparelho. Chame SOMENTE a partir de um toque do aluno.
 */
export async function subscribeThisDevice(vapidPublicKey: string): Promise<SubscribeOutcome> {
  if (!hasPushApis()) return { kind: "failed" };
  let permission: NotificationPermission;
  try {
    permission = await Notification.requestPermission();
  } catch {
    return { kind: "failed" };
  }
  if (permission === "denied") return { kind: "denied" };
  if (permission !== "granted") return { kind: "dismissed" };
  try {
    const registration = await getRegistration();
    const subscription =
      (await registration.pushManager.getSubscription()) ??
      (await withTimeout(
        registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: vapidKeyToBytes(vapidPublicKey),
        }),
        15_000,
      ));
    const payload = toSubscriptionPayload(subscription);
    if (!payload) {
      await subscription.unsubscribe().catch(() => false);
      return { kind: "failed" };
    }
    return { kind: "subscribed", subscription, payload };
  } catch {
    return { kind: "failed" };
  }
}

/**
 * Cancela a inscrição deste aparelho no navegador e devolve o endpoint (para apagar a linha no banco).
 * Nunca lança; `null` = não havia inscrição (ou o navegador não respondeu a tempo).
 */
export async function unsubscribeThisDevice(timeoutMs = 3_000): Promise<string | null> {
  try {
    const subscription = await withTimeout(getCurrentSubscription(), timeoutMs);
    if (!subscription) return null;
    const endpoint = subscription.endpoint;
    await withTimeout(subscription.unsubscribe(), timeoutMs).catch(() => false);
    return endpoint;
  } catch {
    return null;
  }
}
