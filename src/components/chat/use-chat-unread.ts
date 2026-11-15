"use client";

import { useEffect, useSyncExternalStore } from "react";

import { getChatUnreadAction } from "@/lib/chat/actions";
import {
  clearLegacyUnreadStorage,
  totalUnread,
  withoutRoom,
  type UnreadSnapshot,
} from "@/lib/chat/unread";

/**
 * Não lidas do chat (header, trilho, lista, card do Início), vindas do servidor: `get_my_chat_rooms().unread_count`
 * pela Server Action `getChatUnreadAction` (o cliente Supabase de navegador fica só nas rotas de sala). Estado em
 * memória, compartilhado pela aba (sobrevive à navegação no cliente), com no mínimo 30 s entre recontagens.
 * - A sala aberta conta 0 (ela marca a leitura no servidor com `mark_room_read`).
 * - Páginas que já trazem a contagem do RSC (lista, Início) semeiam o estado sem nova consulta.
 */
export const UNREAD_REFRESH_MS = 30_000;

let snapshot: UnreadSnapshot | null = null;
let inflight: Promise<void> | null = null;
let openRoomId: string | null = null;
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

function store(perRoom: Record<string, number>, at: number) {
  const visible = withoutRoom(perRoom, openRoomId);
  snapshot = { at, total: totalUnread(visible), perRoom: visible };
  emit();
}

async function compute(): Promise<void> {
  const startedAt = Date.now();
  const result = await getChatUnreadAction();
  if (!result.ok) return;
  // Um semeio mais novo (RSC) que chegou durante a consulta vence.
  if (snapshot && snapshot.at > startedAt) return;
  store(result.perRoom, startedAt);
}

/** Recalcula no servidor (no máximo 1 a cada 30 s, salvo `force`). */
export function refreshChatUnread(options: { force?: boolean } = {}) {
  if (!options.force && snapshot && Date.now() - snapshot.at < UNREAD_REFRESH_MS) return;
  if (inflight) return;
  inflight = compute()
    .catch(() => {
      // Falha de rede: o badge fica como estava (sem erro visível).
    })
    .finally(() => {
      inflight = null;
    });
}

/** Contagem que veio no RSC da página (lista do chat, card do Início): vira o estado atual, sem consulta. */
export function seedChatUnread(perRoom: Record<string, number>) {
  store(perRoom, Date.now());
}

/**
 * Semeia o estado com as não lidas que a página trouxe do RSC (lista do chat, card do Início) ao montar e sempre que
 * a contagem do servidor mudar (deps primitivas: a chave "id:n").
 */
export function useSeedChatUnread(rooms: readonly { id: string; unreadCount: number }[]) {
  const key = rooms
    .filter((room) => room.unreadCount > 0)
    .map((room) => `${room.id}:${room.unreadCount}`)
    .join(",");
  useEffect(() => {
    const perRoom: Record<string, number> = {};
    for (const entry of key ? key.split(",") : []) {
      const [id, n] = entry.split(":");
      if (id) perRoom[id] = Number(n);
    }
    seedChatUnread(perRoom);
  }, [key]);
}

/** A sala foi lida (`mark_room_read` ok): sai do total na hora, sem consulta. */
export function markChatRoomRead(roomId: string) {
  if (!snapshot || !(roomId in snapshot.perRoom)) return;
  const perRoom = withoutRoom(snapshot.perRoom, roomId);
  snapshot = { at: snapshot.at, total: totalUnread(perRoom), perRoom };
  emit();
}

/** Sala aberta (a contagem dela fica em 0 até sair); `null` ao sair. */
export function setOpenChatRoom(roomId: string | null) {
  openRoomId = roomId;
  if (roomId) markChatRoomRead(roomId);
}

let legacyCleared = false;
let mounted = 0;
let cleanup: (() => void) | null = null;

function attachGlobal() {
  mounted += 1;
  if (mounted === 1) {
    if (!legacyCleared) {
      legacyCleared = true;
      clearLegacyUnreadStorage();
    }
    const onVisible = () => {
      if (document.visibilityState === "visible") refreshChatUnread();
    };
    document.addEventListener("visibilitychange", onVisible);
    cleanup = () => document.removeEventListener("visibilitychange", onVisible);
  }
  return () => {
    mounted -= 1;
    if (mounted === 0) {
      cleanup?.();
      cleanup = null;
    }
  };
}

/** Snapshot das não lidas (`null` até a 1ª contagem — no SSR e na hidratação). */
export function useChatUnread(): UnreadSnapshot | null {
  const value = useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => null,
  );
  useEffect(() => {
    const detach = attachGlobal();
    refreshChatUnread();
    return detach;
  }, []);
  return value;
}

/** Testes: volta ao estado inicial. */
export function resetChatUnreadForTests() {
  snapshot = null;
  inflight = null;
  openRoomId = null;
  legacyCleared = false;
}
