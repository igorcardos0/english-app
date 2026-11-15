"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import { useCallback, useEffect, useRef } from "react";

import type { Database } from "@/lib/supabase/types";

import { markChatRoomRead, setOpenChatRoom } from "./use-chat-unread";

/**
 * Leitura da sala aberta no servidor (`mark_room_read`, O3-DA-03 §D): marca ao abrir e sempre que a sala pede
 * (mensagem nova com a lista no fim, rolar até o fim, "N novas"). No máximo 1 chamada em voo (pedidos durante ela
 * viram 1 chamada depois); com a aba escondida, espera ela voltar a ficar visível. Erro (rede, sala proibida) é
 * ignorado: a próxima leitura tenta de novo. Enquanto a sala está aberta, o badge dela fica em 0.
 */
export function useMarkRoomRead(client: SupabaseClient<Database>, roomId: string): () => void {
  const runner = useRef<(() => void) | null>(null);

  useEffect(() => {
    let disposed = false;
    let inflight = false;
    let again = false;
    let waitingVisible = false;

    const run = () => {
      if (disposed) return;
      if (document.visibilityState === "hidden") {
        waitingVisible = true;
        return;
      }
      if (inflight) {
        again = true;
        return;
      }
      inflight = true;
      Promise.resolve(client.rpc("mark_room_read", { p_room_id: roomId }))
        .then(
          ({ error }) => {
            if (!error && !disposed) markChatRoomRead(roomId);
          },
          () => {
            // rede: a próxima leitura tenta de novo
          },
        )
        .finally(() => {
          inflight = false;
          if (again) {
            again = false;
            run();
          }
        });
    };

    const onVisible = () => {
      if (document.visibilityState !== "hidden" && waitingVisible) {
        waitingVisible = false;
        run();
      }
    };

    document.addEventListener("visibilitychange", onVisible);
    runner.current = run;
    setOpenChatRoom(roomId);
    run(); // abrir a sala = ler
    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", onVisible);
      runner.current = null;
      setOpenChatRoom(null);
    };
  }, [client, roomId]);

  return useCallback(() => runner.current?.(), []);
}
