"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { z } from "zod";

import { correctFieldsMessage, type FieldErrors, type FormState } from "@/lib/validation/form";

export const OFFLINE_MESSAGE = "Sem conexão com a internet. Verifique sua rede e tente de novo.";

type FieldValue = string | boolean;

type Options<F extends string> = {
  /** O MESMO schema Zod da Server Action. */
  schema: z.ZodType;
  /** Ordem dos campos na tela (o foco vai para o primeiro inválido). */
  fields: readonly F[];
  initialValues: Record<F, FieldValue>;
  /** Estado devolvido pelo `useActionState`. */
  state: FormState<F>;
};

function fieldErrorsOf<F extends string>(
  schema: z.ZodType,
  values: Record<F, FieldValue>,
  fields: readonly F[],
): FieldErrors<F> {
  const result = schema.safeParse(values);
  if (result.success) return {};
  const errors: FieldErrors<F> = {};
  for (const issue of result.error.issues) {
    const key = issue.path[0];
    if (typeof key === "string" && (fields as readonly string[]).includes(key)) {
      const field = key as F;
      if (errors[field] === undefined) errors[field] = issue.message;
    }
  }
  return errors;
}

/**
 * Validação de formulário de conta (README §6 A9, §9.3; auth.md): valida no envio e, depois, a cada alteração
 * de campo já tocado; no envio com erro, foca o primeiro campo inválido e anuncia "Corrija {n} campo(s)…".
 * Também aplica a resposta do servidor (erros, campo a focar, campos a limpar) e bloqueia o envio offline.
 */
export function useValidatedForm<F extends string>({
  schema,
  fields,
  initialValues,
  state,
}: Options<F>) {
  const formRef = useRef<HTMLFormElement | null>(null);
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState<FieldErrors<F>>(state.fieldErrors ?? {});
  const [touched, setTouched] = useState<Partial<Record<F, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [offline, setOffline] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [seenAttempt, setSeenAttempt] = useState(state.attempt);
  const [focusRequest, setFocusRequest] = useState<{ field: F; id: number } | null>(null);

  // Resposta nova do servidor (padrão "ajustar estado quando a prop muda", sem efeito).
  if (state.attempt !== seenAttempt) {
    setSeenAttempt(state.attempt);
    const serverErrors: FieldErrors<F> = state.fieldErrors ?? {};
    setErrors(serverErrors);
    if (state.reset?.length) {
      setValues((current) => {
        const next = { ...current };
        for (const field of state.reset ?? [])
          next[field] = typeof current[field] === "boolean" ? false : "";
        return next;
      });
    }
    const invalid = fields.filter((field) => serverErrors[field] !== undefined);
    const target = state.focus ?? invalid[0];
    if (target) setFocusRequest({ field: target, id: state.attempt });
    setAnnouncement(invalid.length > 0 ? correctFieldsMessage(invalid.length) : "");
  }

  // Hidratação: o React preserva o que a pessoa digitou ANTES de o JavaScript carregar, mas o próximo render
  // do campo controlado apagaria. Ao ligar o <form> (ref de callback, no commit), copia esses valores para o estado.
  const initialRef = useRef(initialValues);
  const bindForm = useCallback((form: HTMLFormElement | null) => {
    const firstAttach = formRef.current === null && form !== null;
    formRef.current = form;
    if (!form || !firstAttach) return;
    const initial = initialRef.current;
    const typed: Partial<Record<F, FieldValue>> = {};
    for (const field of Object.keys(initial) as F[]) {
      const element = form.elements.namedItem(field);
      if (!(element instanceof HTMLInputElement) || element.type === "hidden") continue;
      const current = element.type === "checkbox" ? element.checked : element.value;
      if (current !== initial[field]) typed[field] = current;
    }
    if (Object.keys(typed).length > 0) setValues((previous) => ({ ...previous, ...typed }));
  }, []);

  useEffect(() => {
    if (!focusRequest) return;
    const element = formRef.current?.elements.namedItem(focusRequest.field);
    if (element instanceof HTMLElement) element.focus();
  }, [focusRequest]);

  function revalidate(field: F, nextValues: Record<F, FieldValue>) {
    const next = fieldErrorsOf(schema, nextValues, fields);
    setErrors((current) => ({ ...current, [field]: next[field] }));
  }

  function setValue(field: F, value: FieldValue) {
    const nextValues = { ...values, [field]: value };
    setValues(nextValues);
    if (submitted || touched[field]) revalidate(field, nextValues);
  }

  /**
   * Só marca o campo como tocado: o erro aparece no envio ou ao EDITAR de novo um campo já tocado. Validar no
   * blur inseriria a mensagem bem no clique seguinte e empurraria o layout (o clique cairia no lugar errado).
   */
  function handleBlur(field: F) {
    if (touched[field]) return;
    setTouched((current) => ({ ...current, [field]: true }));
  }

  /** `onSubmit` do `<form action>`: cancela o envio se offline ou inválido (a Server Action nem é chamada). */
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    setSubmitted(true);
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      event.preventDefault();
      setOffline(true);
      return;
    }
    setOffline(false);
    const next = fieldErrorsOf(schema, values, fields);
    const invalid = fields.filter((field) => next[field] !== undefined);
    setErrors(next);
    if (invalid.length === 0) return;
    event.preventDefault();
    const first = invalid[0];
    if (first) setFocusRequest({ field: first, id: Date.now() });
    // Alterna um espaço no fim para o leitor de tela repetir o mesmo texto num 2º envio.
    setAnnouncement((current) => {
      const message = correctFieldsMessage(invalid.length);
      return current === message ? `${message} ` : message;
    });
  }

  const api = {
    values,
    errors,
    setValue,
    handleBlur,
    handleSubmit,
    announcement,
    /** Mensagem geral: offline (cliente) ou a do servidor. */
    generalMessage: offline
      ? OFFLINE_MESSAGE
      : state.status === "error"
        ? state.message
        : undefined,
  };
  /** `[api, bindForm]` — `bindForm` é a ref de callback do `<form ref={bindForm}>` (separada do resto). */
  return [api, bindForm] as const;
}
