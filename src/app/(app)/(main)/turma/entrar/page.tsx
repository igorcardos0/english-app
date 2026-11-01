import type { Metadata } from "next";

import { JoinClassForm } from "@/components/classes/join-class-form";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Emblem } from "@/components/ui/emblem";
import { Icon } from "@/components/ui/icon";
import { MascotBubble } from "@/components/ui/mascot-bubble";
import { parseClassCode } from "@/lib/classes/code";
import { getMyClass } from "@/lib/classes/queries";

export const metadata: Metadata = { title: "Entrar numa turma" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * Entrar numa turma (ranking-turmas.md). Sub-rota: o h1 está no AppHeader. `?codigo=` só preenche o campo se for válido
 * (nunca ecoa valor inválido). Quem já tem turma vê o card "Você está na {turma}" no lugar do formulário.
 */
export default async function JoinClassPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const raw = Array.isArray(params.codigo) ? params.codigo[0] : params.codigo;
  const initialCode = parseClassCode(raw);
  const mine = await getMyClass();

  if (mine.ok && mine.group) {
    const group = mine.group;
    return (
      <Card variant="highlight" aria-labelledby="turma-atual" className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <Emblem symbol={group.emblemSymbol} color={group.emblemColor} size="sm" />
          <CardTitle id="turma-atual" className="break-words">
            Você está na {group.name}
          </CardTitle>
        </div>
        <p className="type-body-sm text-fg-muted">
          Para trocar de turma, só o admin pode mudar você.
        </p>
        <ButtonLink href="/turma" className="self-start">
          Ver minha turma
        </ButtonLink>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-(--bt-space-stack-lg)">
      <MascotBubble pose="thinking">Digite o código que você recebeu.</MascotBubble>
      <JoinClassForm initialCode={initialCode} />
      <p className="flex items-start gap-2 border-t-(length:--bt-border-width-default) border-default pt-3 type-caption text-fg-muted">
        <span aria-hidden="true" className="shrink-0">
          <Icon name="info" />
        </span>
        Uma turma por aluno. Para trocar depois, só o admin pode mudar você de turma.
      </p>
    </div>
  );
}
