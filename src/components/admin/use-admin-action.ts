"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";

import { useToast } from "@/components/ui/toast";
import { MFA_CHALLENGE_PATH, type AdminActionResult } from "@/lib/admin/action-result";

/**
 * Executa uma Server Action admin a partir de uma folha cliente: estado `pending`, sessão sem aal2 → desafio MFA,
 * falha → Toast de erro (a mensagem já vem traduzida do servidor), sucesso → `router.refresh()`.
 * Devolve o resultado para o chamador decidir o Toast de sucesso (com "Desfazer" quando reversível).
 */
export function useAdminAction() {
  const router = useRouter();
  const toast = useToast();
  const [pending, setPending] = useState(false);

  const run = useCallback(
    async <T>(
      action: () => Promise<AdminActionResult<T>>,
      options: { errorPrefix?: string; silentError?: boolean } = {},
    ): Promise<AdminActionResult<T>> => {
      setPending(true);
      try {
        const result = await action();
        if (!result.ok) {
          if (result.mfaRequired) {
            toast.show(result.message, { variant: "error" });
            router.push(MFA_CHALLENGE_PATH);
          } else if (!options.silentError) {
            toast.show(
              options.errorPrefix ? `${options.errorPrefix} ${result.message}` : result.message,
              {
                variant: "error",
              },
            );
          }
        } else {
          router.refresh();
        }
        return result;
      } catch {
        const message = "Não deu para concluir agora. Tente de novo.";
        if (!options.silentError) toast.show(message, { variant: "error" });
        return { ok: false, message };
      } finally {
        setPending(false);
      }
    },
    [router, toast],
  );

  return { run, pending, toast };
}
