"use client";

import { useEffect, useRef } from "react";

import { useToast } from "@/components/ui/toast";

/**
 * Mostra uma vez o Toast de um aviso já validado pela allow-list (`/entrar?aviso=`) e tira o `aviso` da URL,
 * para não repetir ao recarregar. O texto vem do servidor (constante), nunca do parâmetro.
 */
export function NoticeToast({ message }: { message: string }) {
  const toast = useToast();
  const shown = useRef(false);

  useEffect(() => {
    if (shown.current) return;
    shown.current = true;
    toast.show(message, { variant: "success" });
    const url = new URL(window.location.href);
    if (url.searchParams.has("aviso")) {
      url.searchParams.delete("aviso");
      window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}`);
    }
  }, [message, toast]);

  return null;
}
