"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icon";
import { ListItemButton } from "@/components/ui/list-item";

/** Sobre › Créditos (perfil-configuracoes.md › Microcopy). */
export function CreditsItem() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <ListItemButton
        title="Créditos"
        leading={<Icon name="info" />}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      />
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Créditos"
        footer={
          <Button variant="secondary" onClick={() => setOpen(false)}>
            Fechar
          </Button>
        }
      >
        <p className="type-body text-fg">
          Imagens de emoji: Twemoji, CC BY 4.0. Fontes: Pixelify Sans e Nunito (SIL Open Font
          License).
        </p>
      </Dialog>
    </>
  );
}
