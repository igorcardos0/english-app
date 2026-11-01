import type { z } from "zod";

/**
 * Estado dos formulários com Server Action + `useActionState` (módulo puro, usado no servidor e no cliente).
 * Arquivos de Server Actions só exportam funções assíncronas: tipos e constantes compartilhados ficam aqui.
 */
export type FieldErrors<F extends string = string> = Partial<Record<F, string>>;

export type FormState<F extends string = string> = {
  status: "idle" | "error" | "success";
  /** Conta as respostas do servidor: o cliente reage (foco, anúncio) mesmo quando o erro se repete. */
  attempt: number;
  /** Erro geral (InlineAlert acima do botão) ou texto de sucesso. */
  message?: string;
  fieldErrors?: FieldErrors<F>;
  /** Campo que recebe o foco depois da resposta (ex.: senha após credencial inválida). */
  focus?: F;
  /** Campos que o cliente apaga depois da resposta (ex.: senha). */
  reset?: readonly F[];
  /** Valores não secretos devolvidos para o caso sem JavaScript (o e-mail digitado, por exemplo). */
  values?: Partial<Record<F, string>>;
  /** Situação especial que muda a tela inteira (ex.: `"expired"` = link de recuperação vencido). */
  code?: "expired";
};

export const IDLE_FORM_STATE: FormState<never> = Object.freeze({ status: "idle", attempt: 0 });

/** Próximo número de tentativa a partir do estado anterior (qualquer coisa estranha recomeça do 1). */
export function nextAttempt(previous: unknown): number {
  if (previous && typeof previous === "object" && "attempt" in previous) {
    const value = (previous as { attempt: unknown }).attempt;
    if (typeof value === "number" && Number.isInteger(value) && value >= 0) return value + 1;
  }
  return 1;
}

/**
 * `FormData` → objeto simples para o Zod `.strict()`. Descarta só os campos internos do React/Next
 * (`$ACTION_*`), para que qualquer outra chave extra seja recusada pelo schema. Arquivos viram `null`.
 */
export function formDataToObject(formData: FormData): Record<string, string | null> {
  const result: Record<string, string | null> = {};
  for (const [key, value] of formData.entries()) {
    if (key.startsWith("$ACTION")) continue;
    result[key] = typeof value === "string" ? value : null;
  }
  return result;
}

/** Primeira mensagem de cada campo (na ordem dos issues do Zod). Erros sem campo vão em `_form`. */
export function zodFieldErrors(error: z.ZodError): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of error.issues) {
    const key = typeof issue.path[0] === "string" ? issue.path[0] : "_form";
    if (errors[key] === undefined) errors[key] = issue.message;
  }
  return errors;
}

/** Anúncio do envio com erro (README §9.3): "Corrija 1 campo para continuar." / "Corrija 2 campos…". */
export function correctFieldsMessage(count: number): string {
  return count === 1
    ? "Corrija 1 campo para continuar."
    : `Corrija ${count} campos para continuar.`;
}
