"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icon";
import { CHAT_TEXT } from "@/lib/chat/types";

const RULES = [
  "Escreva em inglês, mesmo que com erros: é para praticar.",
  "Respeito sempre. Ofensas, assédio e spam levam a suspensão ou banimento.",
  "Não compartilhe dados pessoais (telefone, endereço, senhas).",
  "Links não abrem aqui. Desconfie de quem pede para você sair do app.",
  "Viu algo errado? Toque na mensagem e escolha Denunciar.",
] as const;

/**
 * EnglishOnlyNotice (componentes.md): faixa fixa no topo da sala, `role="note"`, `lang="en"`, não dispensável.
 * "Rules" abre o Sheet "Regras do chat" (em PT).
 */
export function EnglishOnlyNotice() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div
        role="note"
        lang="en"
        className="flex items-center gap-3 border-b-(length:--bt-border-width-default) border-default bg-info-subtle px-gutter py-2 text-fg"
      >
        <Icon name="info" />
        <p className="min-w-0 flex-1 type-body-sm">{CHAT_TEXT.englishOnly}</p>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="min-h-touch-target shrink-0 rounded-md px-2 type-label text-fg-link underline"
        >
          Rules
        </button>
      </div>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Regras do chat"
        footer={
          <Button onClick={() => setOpen(false)} data-autofocus="">
            Entendi
          </Button>
        }
      >
        <ul className="flex list-disc flex-col gap-2 pl-5 type-body text-fg">
          {RULES.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
      </Dialog>
    </>
  );
}
