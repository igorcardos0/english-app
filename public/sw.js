/*
 * BitEnglish — service worker (ADR-005; docs/design/ux/pwa.md; threat-model SR-FE-62).
 * Sem importScripts e sem dependência. Escopo "/" (registrado por src/components/pwa/service-worker-register.tsx).
 *
 * O que fica em cache:
 *   - /offline (pré-carregada no install) — página autocontida do mascote, servida quando uma navegação falha sem rede.
 *   - /_next/static/* e /brand/* (cache-first): arquivos públicos e imutáveis (hash no nome ou assets da marca).
 * O que NUNCA fica em cache: HTML de navegação (é sempre da rede), /api/*, requisições RSC (cabeçalho RSC /
 * Next-Router-* ou parâmetro _rsc), /_next/image, outras origens e qualquer método diferente de GET.
 *
 * Ao mudar este arquivo ou a página offline, troque CACHE_VERSION: o activate apaga os caches antigos.
 * Push e "Nova versão disponível" ficam para a Onda 3.
 */
const CACHE_VERSION = "v1";
const CACHE_PREFIX = "bitenglish-";
const OFFLINE_CACHE = `${CACHE_PREFIX}offline-${CACHE_VERSION}`;
const STATIC_CACHE = `${CACHE_PREFIX}static-${CACHE_VERSION}`;
const OFFLINE_URL = "/offline";
/** Limite de entradas do cache de estáticos (chunks de deploys antigos saem primeiro). */
const STATIC_MAX_ENTRIES = 150;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(OFFLINE_CACHE)
      .then((cache) => cache.add(new Request(OFFLINE_URL, { cache: "reload" }))),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([OFFLINE_CACHE, STATIC_CACHE]);
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => name.startsWith(CACHE_PREFIX) && !keep.has(name))
          .map((name) => caches.delete(name)),
      );
      // Navigation preload: a rede começa em paralelo ao boot do SW (sem custo de latência nas navegações).
      if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
      await self.clients.claim();
    })(),
  );
});

function isRscRequest(request, url) {
  return (
    url.searchParams.has("_rsc") ||
    request.headers.has("RSC") ||
    request.headers.has("Next-Router-State-Tree") ||
    request.headers.has("Next-Router-Prefetch") ||
    request.headers.has("Next-Router-Segment-Prefetch")
  );
}

function isImmutableAsset(url) {
  return url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/brand/");
}

async function trimCache(cache) {
  const keys = await cache.keys();
  const excess = keys.length - STATIC_MAX_ENTRIES;
  for (let i = 0; i < excess; i += 1) await cache.delete(keys[i]);
}

/** Navegação: sempre da rede (network-first, nada é guardado); sem rede → /offline do cache. */
async function handleNavigation(event) {
  try {
    const preloaded = await event.preloadResponse;
    if (preloaded) return preloaded;
    return await fetch(event.request);
  } catch {
    const offline = await caches.match(OFFLINE_URL, { cacheName: OFFLINE_CACHE });
    return offline || Response.error();
  }
}

/** Estáticos imutáveis: cache-first; só respostas 200 da própria origem entram no cache. */
async function handleImmutableAsset(request) {
  const cache = await caches.open(STATIC_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok && response.type === "basic") {
    await cache.put(request, response.clone());
    await trimCache(cache);
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(handleNavigation(event));
    return;
  }

  // RSC, API e todo o resto: o navegador vai direto à rede (o SW não responde nem guarda).
  if (isRscRequest(request, url) || url.pathname.startsWith("/api/")) return;
  if (isImmutableAsset(url)) event.respondWith(handleImmutableAsset(request));
});
