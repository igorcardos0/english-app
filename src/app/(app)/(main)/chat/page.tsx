import type { Metadata } from "next";

import { ComingSoonBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "Chat" };

/** Chat (RF-12) — sub-rota: o h1 "Chat" está no AppHeader. Salas e DMs chegam na Onda 3. */
export default function ChatPage() {
  return (
    <Card aria-labelledby="chat-vazio">
      <EmptyState
        mascot="surprised"
        titleId="chat-vazio"
        badge={<ComingSoonBadge />}
        title="O chat chega em breve"
        description="Sala geral, sala da sua turma e conversas diretas para praticar inglês com outros alunos, com moderação."
        action={
          <ButtonLink href="/inicio" variant="secondary">
            Ir para o Início
          </ButtonLink>
        }
      />
    </Card>
  );
}
