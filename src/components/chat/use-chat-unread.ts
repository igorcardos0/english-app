"use client";

import { useEffect, useSyncExternalStore } from "react";

import { getChatUnreadAction } from "@/lib/chat/actions";
import {
  UNREAD_CACHE_KEY,
  UNREAD_CHANGED_EVENT,
  readBaseline,
  readSeenMap,
  readUnreadCache,
  writeUnreadCache,
  type UnreadSnapshot,
} from "@/lib/chat/unread";

/**
 * Não lidas do chat neste aparelho (header, trilho, lista, card do Início). Calculado depois da hidratação por uma
 * Server Action (`getChatUnreadAction`) — o cliente Supabase de navegador fica só nas rotas de sala — e nenhuma
 * consulta extra no render do servidor de cada página. Cache de 60 s em localStorage (compartilhado entre abas).
 * Abrir uma sala zera aquela sala localmente, sem nova consulta.
 */
let snapshot: UnreadSnapshot | null = null;
let inflight: Promise<void> | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

async function compute(): Promise<void> {
  const now = Date.now();
  const result = await getChatUnreadAction({ seen: readSeenMap(), baseline: readBaseline(now) });
  if (!result.ok) return;
  snapshot = { at: now, total: result.total, perRoom: result.perRoom };
  writeUnreadCache(snapshot);
  emit();
}

/** Recalcula (respeitando o cache de 60 s, salvo `force`). */
export function refreshChatUnread(options: { force?: boolean } = {}) {
  if (!options.force) {
    const cached = readUnreadCache(Date.now());
    if (cached) {
      if (cached.at !== snapshot?.at) {
        snapshot = cached;
        emit();
      }
      return;
    }
  }
  if (inflight) return;
  inflight = compute()
    .catch(() => {
      // Falha de rede: o badge fica como estava (sem erro visível).
    })
    .finally(() => {
      inflight = null;
    });
}

/** A sala aberta foi lida: zera só ela, sem consulta. */
function onRoomSeen(event: Event) {
  const roomId = (event as CustomEvent<{ roomId?: string }>).detail?.roomId;
  if (!snapshot || !roomId || !(roomId in snapshot.perRoom)) return;
  const perRoom = { ...snapshot.perRoom };
  delete perRoom[roomId];
  snapshot = {
    at: snapshot.at,
    total: Object.values(perRoom).reduce((sum, n) => sum + n, 0),
    perRoom,
  };
  emit();
}

let globalListeners = 0;
function attachGlobal() {
  globalListeners += 1;
  if (globalListeners > 1) return () => detach();
  const onStorage = (event: StorageEvent) => {
    if (event.key === UNREAD_CACHE_KEY) refreshChatUnread();
  };
  const onVisible = () => {
    if (document.visibilityState === "visible") refreshChatUnread();
  };
  window.addEventListener(UNREAD_CHANGED_EVENT, onRoomSeen);
  window.addEventListener("storage", onStorage);
  document.addEventListener("visibilitychange", onVisible);
  cleanup = () => {
    window.removeEventListener(UNREAD_CHANGED_EVENT, onRoomSeen);
    window.removeEventListener("storage", onStorage);
    document.removeEventListener("visibilitychange", onVisible);
  };
  return () => detach();
}
let cleanup: (() => void) | null = null;
function detach() {
  globalListeners -= 1;
  if (globalListeners === 0) {
    cleanup?.();
    cleanup = null;
  }
}

/** Snapshot das não lidas (`null` até calcular — no SSR e na hidratação). */
export function useChatUnread(): UnreadSnapshot | null {
  const value = useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => null,
  );
  useEffect(() => {
    const detachGlobal = attachGlobal();
    refreshChatUnread();
    return detachGlobal;
  }, []);
  return value;
}
