"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { AppHeader } from "@/components/layout/app-header";
import { BottomNav } from "@/components/layout/main-nav";

/**
 * Casca do grupo `(chat)`: a lista `/chat` mantém o AppHeader de sub-rota ("Chat") e a BottomNav (< lg);
 * dentro de uma sala é modo foco no mobile (navegacao.md §6) — a sala desenha o próprio header.
 */
export function ChatChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isList = pathname === "/chat" || pathname === "/chat/";
  return (
    <>
      {isList ? <AppHeader /> : null}
      {children}
      {isList ? <BottomNav /> : null}
    </>
  );
}
