"use client";

import { useTransition } from "react";

import { useToast } from "@/components/ui/toast";
import { updateProfileAction, type ActionResult } from "@/lib/profile/actions";

type FieldError = Extract<ActionResult, { ok: false }>;

type SaveOptions = {
  /** Toast de sucesso ("Nome atualizado."). */
  successMessage: string;
  onSuccess?: () => void;
  /** Erro de um campo específico (mostrar no próprio campo). Sem ele, o erro vira Toast. */
  onFieldError?: (error: FieldError) => void;
};

const SAVE_FAILED = "Não deu para salvar. Tente de novo.";

/** Salva um patch do perfil pela Server Action, com estado pendente e Toasts (perfil-configuracoes.md › Estados). */
export function useProfileUpdate() {
  const [pending, startTransition] = useTransition();
  const toast = useToast();

  function save(
    patch: Record<string, unknown>,
    { successMessage, onSuccess, onFieldError }: SaveOptions,
  ) {
    startTransition(async () => {
      let result: ActionResult;
      try {
        result = await updateProfileAction(patch);
      } catch {
        toast.show(SAVE_FAILED, { variant: "error" });
        return;
      }
      if (result.ok) {
        toast.show(successMessage, { variant: "success" });
        onSuccess?.();
      } else if (result.field && onFieldError) {
        onFieldError(result);
      } else {
        toast.show(result.message || SAVE_FAILED, { variant: "error" });
      }
    });
  }

  return { pending, save };
}
