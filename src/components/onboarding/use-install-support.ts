"use client";

import { useSyncExternalStore } from "react";

/**
 * Suporte à instalação do PWA no aparelho (pwa.md › Instalar o app), lido sem efeito com `useSyncExternalStore`:
 * - `standalone`: já roda instalado (`display-mode: standalone` ou `navigator.standalone` no iOS) → passo pulado;
 * - `prompt`: Android/Chrome guardou o `beforeinstallprompt` (usado uma vez só);
 * - `ios-safari` / `ios-other`: instruções "Compartilhar › Adicionar à Tela de Início" / "abra no Safari";
 * - `unsupported`: sem evento e não é iOS → passo pulado;
 * - `unknown`: ainda no servidor (antes da hidratação).
 */
export type InstallSupport =
  "unknown" | "standalone" | "prompt" | "ios-safari" | "ios-other" | "unsupported";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
let attached = false;

function notify() {
  for (const listener of listeners) listener();
}

function attach() {
  if (attached || typeof window === "undefined") return;
  attached = true;
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault(); // guarda para o botão "Instalar o app" (sem a mini-barra do navegador)
    deferredPrompt = event as BeforeInstallPromptEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    installed = true;
    deferredPrompt = null;
    notify();
  });
  window.matchMedia("(display-mode: standalone)").addEventListener("change", notify);
}

function subscribe(listener: () => void) {
  attach();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function isStandalone(): boolean {
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return iosStandalone || window.matchMedia("(display-mode: standalone)").matches;
}

function iosBrowser(): "ios-safari" | "ios-other" | null {
  const ua = navigator.userAgent;
  const isIos =
    /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  if (!isIos) return null;
  // Chrome, Firefox, Edge e outros no iOS não instalam PWA pelo menu Compartilhar.
  return /CriOS|FxiOS|EdgiOS|OPiOS|GSA\//.test(ua) ? "ios-other" : "ios-safari";
}

function getSnapshot(): InstallSupport {
  if (installed || isStandalone()) return "standalone";
  if (deferredPrompt) return "prompt";
  return iosBrowser() ?? "unsupported";
}

function getServerSnapshot(): InstallSupport {
  return "unknown";
}

export function useInstallSupport(): InstallSupport {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/** Abre o diálogo do navegador (Android). `true` = aceitou. O evento só vale uma vez. */
export async function promptInstall(): Promise<boolean> {
  const event = deferredPrompt;
  if (!event) return false;
  deferredPrompt = null;
  try {
    await event.prompt();
    const choice = await event.userChoice;
    if (choice.outcome === "accepted") installed = true;
    return choice.outcome === "accepted";
  } finally {
    notify();
  }
}

/** Passo 5 tem algo a mostrar neste aparelho? (senão o onboarding pula para o 6). */
export function canOfferInstall(support: InstallSupport): boolean {
  return support === "prompt" || support === "ios-safari" || support === "ios-other";
}

const DECLINE_KEY = "bt-install-declined";

/** Recusa por aparelho (pwa.md › Dados: `localStorage`), para a política de não insistir. Nunca guarda token. */
export function rememberInstallDeclined(): void {
  try {
    const raw = window.localStorage.getItem(DECLINE_KEY);
    const previous = raw ? (JSON.parse(raw) as { count?: unknown }) : null;
    const count = typeof previous?.count === "number" ? previous.count + 1 : 1;
    window.localStorage.setItem(
      DECLINE_KEY,
      JSON.stringify({ count, at: new Date().toISOString() }),
    );
  } catch {
    // modo privado / armazenamento bloqueado: só não lembra a recusa
  }
}
