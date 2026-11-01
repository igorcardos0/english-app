"use client";

import { useState, useTransition } from "react";

import { removeThisDeviceSubscription } from "@/components/push/use-push-reminder";
import { IllustratedIcon } from "@/components/ui/brand-image";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Icon } from "@/components/ui/icon";
import { ListItemButton } from "@/components/ui/list-item";
import { signOutAction, signOutEverywhereAction } from "@/lib/auth/actions";

function useSignOut(action: () => Promise<void>) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  return {
    open,
    pending,
    openDialog: () => setOpen(true),
    cancel: () => setOpen(false),
    // Antes do signOut: remove a inscrição push DESTE aparelho (navegador + linha do banco, que exige a sessão),
    // com teto de 2,5 s — o logout nunca trava. A action sempre redireciona para /entrar?aviso=saiu.
    confirm: () =>
      startTransition(async () => {
        await removeThisDeviceSubscription();
        await action();
      }),
  };
}

/** Sair ⇢ ConfirmDialog (auth.md › Sair). */
export function SignOutItem() {
  const signOut = useSignOut(signOutAction);
  return (
    <>
      <ListItemButton
        title="Sair"
        chevron={false}
        leading={<IllustratedIcon path="actions/logout" size={32} />}
        aria-haspopup="dialog"
        onClick={signOut.openDialog}
      />
      <ConfirmDialog
        open={signOut.open}
        onCancel={signOut.cancel}
        onConfirm={signOut.confirm}
        loading={signOut.pending}
        title="Sair da conta?"
        description="Você pode entrar de novo quando quiser com seu e-mail e senha."
        confirmLabel="Sair"
        confirmVariant="primary"
      />
    </>
  );
}

/** Sair de todos os dispositivos (revoga todas as sessões). */
export function SignOutEverywhereItem() {
  const signOut = useSignOut(signOutEverywhereAction);
  return (
    <>
      <ListItemButton
        title="Sair de todos os dispositivos"
        subtitle="Encerra a sessão neste e nos outros aparelhos."
        chevron={false}
        leading={<Icon name="lock" />}
        aria-haspopup="dialog"
        onClick={signOut.openDialog}
      />
      <ConfirmDialog
        open={signOut.open}
        onCancel={signOut.cancel}
        onConfirm={signOut.confirm}
        loading={signOut.pending}
        title="Sair de todos os dispositivos?"
        description="Você sai da conta neste e em todos os outros aparelhos onde entrou. Para voltar, entre de novo com seu e-mail e senha."
        confirmLabel="Sair de todos"
      />
    </>
  );
}
