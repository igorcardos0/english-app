"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icon";

/** Passo a passo do iPhone (pwa.md › InstallPrompt iOS): `ol` com o nome dos botões do Safari escrito ao lado do glifo. */
export function IosInstallSteps() {
  return (
    <ol className="flex list-decimal flex-col gap-2 pl-6 type-body text-fg">
      <li>
        Toque em{" "}
        <span className="inline-flex items-center gap-1 rounded-sm border-hairline border-default px-1 align-middle">
          <Icon name="share-ios" />
          <strong>Compartilhar</strong>
        </span>{" "}
        na barra do Safari.
      </li>
      <li>
        Role e toque em{" "}
        <span className="inline-flex items-center gap-1 rounded-sm border-hairline border-default px-1 align-middle">
          <Icon name="add-to-home" />
          <strong>Adicionar à Tela de Início</strong>
        </span>
        .
      </li>
      <li>
        Toque em <strong>Adicionar</strong>.
      </li>
    </ol>
  );
}

/** "Como instalar" (Configurações › Lembrete, iPhone sem o app): abre o Dialog "Instale no iPhone". */
export function HowToInstallButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="self-start"
      >
        Como instalar
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Instale no iPhone"
        footer={
          <Button onClick={() => setOpen(false)} data-autofocus="">
            Entendi
          </Button>
        }
      >
        <IosInstallSteps />
      </Dialog>
    </>
  );
}
