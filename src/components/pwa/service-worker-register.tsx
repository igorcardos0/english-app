"use client";

import { useEffect } from "react";

/** Caminho e escopo fixos do service worker (SR-FE-62): `public/sw.js`, escopo `/`. */
export const SERVICE_WORKER_URL = "/sw.js";

/**
 * Registra o service worker depois do `load` (não disputa banda com o carregamento da página) e só no build de
 * produção (em `next dev` um SW atrapalharia o HMR). `updateViaCache: "none"`: o navegador sempre confere o sw.js
 * na rede. O fluxo "Nova versão disponível" (skipWaiting + Toast) fica para a Onda 3.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;

    const register = () => {
      navigator.serviceWorker
        .register(SERVICE_WORKER_URL, { scope: "/", updateViaCache: "none" })
        .catch((error: unknown) => {
          // Sem SW o app continua funcionando (só perde a página offline e a instalação).
          console.warn("[pwa] service worker não registrado:", error);
        });
    };

    if (document.readyState === "complete") {
      register();
      return;
    }
    window.addEventListener("load", register, { once: true });
    return () => window.removeEventListener("load", register);
  }, []);

  return null;
}
