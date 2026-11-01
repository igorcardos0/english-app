"use client";

import { useEffect, useRef, useState } from "react";

import { toMessageRow, type MessageRow } from "@/lib/chat/types";
import { createClient } from "@/lib/supabase/client";

export type ConnectionState = "connecting" | "connected" | "reconnecting";

/** A faixa "Reconectando ao chat…" só aparece depois de 3 s sem conexão (chat.md › Interação). */
export const RECONNECT_BANNER_DELAY_MS = 3000;

type Handlers = {
  onInsert(row: MessageRow): void;
  onUpdate(row: MessageRow): void;
  /**
   * Canal pronto: buscar o que chegou desde a última recebida — na 1ª conexão cobre o intervalo entre a carga no
   * servidor e a assinatura; `afterDrop` = voltou depois de uma queda (anuncia "Chat conectado.").
   */
  onConnected(info: { afterDrop: boolean }): void;
};

/**
 * Realtime **só da sala aberta** (ADR-006, RNF-05, contrato §4): um canal `room:<id>` com `postgres_changes`
 * INSERT e UPDATE em `public.messages` filtrados por `room_id=eq.<id>` (a RLS `messages_select_accessible` vale por
 * assinante). Sair da sala (desmontar) remove o canal. Quedas: estado `reconnecting` após 3 s; ao voltar,
 * `onConnected()`.
 */
export function useRoomChannel(roomId: string, handlers: Handlers): ConnectionState {
  const [state, setState] = useState<ConnectionState>("connecting");
  const handlersRef = useRef(handlers);

  useEffect(() => {
    handlersRef.current = handlers;
  });

  useEffect(() => {
    const supabase = createClient();
    let bannerTimer: number | null = null;
    let dropped = false;
    let everConnected = false;
    let disposed = false;

    const startBannerTimer = () => {
      if (bannerTimer !== null || disposed) return;
      bannerTimer = window.setTimeout(() => {
        bannerTimer = null;
        if (!disposed) setState("reconnecting");
      }, RECONNECT_BANNER_DELAY_MS);
    };
    const clearBannerTimer = () => {
      if (bannerTimer !== null) window.clearTimeout(bannerTimer);
      bannerTimer = null;
    };

    const onConnected = () => {
      clearBannerTimer();
      setState("connected");
      if (dropped || !everConnected) {
        handlersRef.current.onConnected({ afterDrop: dropped && everConnected });
      }
      dropped = false;
      everConnected = true;
    };
    const onDropped = () => {
      dropped = true;
      startBannerTimer();
    };

    const filter = `room_id=eq.${roomId}`;
    const channel = supabase
      .channel(`room:${roomId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter },
        (p) => {
          const row = toMessageRow(p.new);
          if (row && row.room_id === roomId) handlersRef.current.onInsert(row);
        },
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "messages", filter },
        (p) => {
          const row = toMessageRow(p.new);
          if (row && row.room_id === roomId) handlersRef.current.onUpdate(row);
        },
      )
      .subscribe((status) => {
        if (disposed) return;
        if (status === "SUBSCRIBED") onConnected();
        else onDropped();
      });

    // Sem conexão no aparelho: a faixa aparece em 3 s mesmo antes de o socket perceber a queda.
    const onOffline = () => onDropped();
    const onOnline = () => {
      if (channel.state === "joined") onConnected();
    };
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    // Ainda conectando: a faixa também aparece se a 1ª conexão demorar mais de 3 s.
    startBannerTimer();

    return () => {
      disposed = true;
      clearBannerTimer();
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
      void supabase.removeChannel(channel);
    };
  }, [roomId]);

  return state;
}
