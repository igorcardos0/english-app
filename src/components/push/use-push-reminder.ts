"use client";

import { useCallback, useEffect, useState } from "react";

import {
  deletePushSubscriptionAction,
  hasPushSubscriptionAction,
  savePushSubscriptionAction,
} from "@/lib/push/actions";
import {
  getCurrentSubscription,
  getPushEnvironment,
  subscribeThisDevice,
  unsubscribeThisDevice,
} from "@/lib/push/client";

/** Chave pública VAPID embutida no build (`NEXT_PUBLIC_*`); ausente = lembrete indisponível neste ambiente. */
const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

export type PushReminderStatus =
  "checking" | "unsupported" | "ios-needs-install" | "no-key" | "denied" | "off" | "on";

export type EnableOutcome = "on" | "denied" | "dismissed" | "failed";

/**
 * Estado do lembrete diário NESTE aparelho (pwa.md › Ativar lembrete). Ler o estado nunca pede permissão: o pedido
 * do navegador só acontece em `enable()`, chamado pelo toque em "Ativar lembrete"/Switch (SR-FE-22).
 * "on" = há inscrição no navegador **e** a linha em `push_subscriptions` (o cron pode tê-la apagado após 404/410).
 */
export function usePushReminder() {
  const [status, setStatus] = useState<PushReminderStatus>("checking");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function detect() {
      const env = getPushEnvironment(VAPID_PUBLIC_KEY);
      let next: PushReminderStatus = env === "ready" ? "off" : env;
      if (env === "ready") {
        try {
          const subscription = await getCurrentSubscription();
          if (
            subscription &&
            (await hasPushSubscriptionAction({ endpoint: subscription.endpoint }))
          )
            next = "on";
        } catch {
          next = "off";
        }
      }
      if (!cancelled) setStatus(next);
    }
    void detect();
    return () => {
      cancelled = true;
    };
  }, []);

  const enable = useCallback(async (): Promise<EnableOutcome> => {
    if (!VAPID_PUBLIC_KEY) return "failed";
    setBusy(true);
    try {
      const outcome = await subscribeThisDevice(VAPID_PUBLIC_KEY);
      if (outcome.kind === "denied") {
        setStatus("denied");
        return "denied";
      }
      if (outcome.kind === "dismissed") return "dismissed";
      if (outcome.kind === "failed") return "failed";
      let saved = false;
      try {
        saved = (await savePushSubscriptionAction(outcome.payload)).ok;
      } catch {
        saved = false;
      }
      if (!saved) {
        await outcome.subscription.unsubscribe().catch(() => false);
        setStatus("off");
        return "failed";
      }
      setStatus("on");
      return "on";
    } finally {
      setBusy(false);
    }
  }, []);

  const disable = useCallback(async (): Promise<boolean> => {
    setBusy(true);
    try {
      const endpoint = await unsubscribeThisDevice();
      let ok = true;
      if (endpoint) {
        try {
          ok = (await deletePushSubscriptionAction({ endpoint })).ok;
        } catch {
          ok = false;
        }
      }
      setStatus("off");
      return ok;
    } finally {
      setBusy(false);
    }
  }, []);

  return { status, busy, enable, disable };
}

/**
 * Remove a inscrição deste aparelho antes do "Sair" (navegador + linha do banco), com teto de tempo: o logout nunca
 * espera mais que `timeoutMs`. Nunca lança.
 */
export async function removeThisDeviceSubscription(timeoutMs = 2_500): Promise<void> {
  const work = (async () => {
    const endpoint = await unsubscribeThisDevice(timeoutMs);
    if (endpoint) await deletePushSubscriptionAction({ endpoint }).catch(() => null);
  })();
  await Promise.race([
    work.catch(() => undefined),
    new Promise<void>((resolve) => window.setTimeout(resolve, timeoutMs)),
  ]);
}
