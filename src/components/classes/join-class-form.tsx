"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";

import { ClassCodeField } from "@/components/onboarding/class-code-field";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Emblem } from "@/components/ui/emblem";
import { LottieEffect } from "@/components/ui/lottie-effect";
import {
  joinClassAction,
  type JoinClassActionResult,
  type JoinedGroup,
} from "@/lib/classes/actions";
import { CLASS_CODE_MESSAGES, parseClassCode } from "@/lib/classes/code";
import { alreadyMemberMessage, JOIN_CLASS_MESSAGES } from "@/lib/classes/messages";

type FormError = { message: string; showMyClassLink?: boolean };

/**
 * Entrar numa turma (ranking-turmas.md › Entrar numa turma). Reaproveita `joinClassAction` (Zod + RPC no servidor) e o
 * `ClassCodeField` do onboarding. Validação local sem Zod (contrato §4). Com `?codigo=` válido o campo vem preenchido e o
 * foco vai ao botão — nada entra sozinho. Erro: mensagem `role="alert"`, foco no campo com o texto selecionado; limite
 * de tentativas desativa o botão. Sucesso: card com confete e foco no `h2`.
 */
export function JoinClassForm({ initialCode }: { initialCode: string | null }) {
  const [code, setCode] = useState(initialCode ?? "");
  const [error, setError] = useState<FormError | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [joined, setJoined] = useState<JoinedGroup | null>(null);
  const [pending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const successRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (initialCode)
      formRef.current?.querySelector<HTMLButtonElement>("[data-join-button]")?.focus();
  }, [initialCode]);

  useEffect(() => {
    if (joined) successRef.current?.focus();
  }, [joined]);

  function focusField() {
    const input = formRef.current?.querySelector<HTMLInputElement>('input[name="code"]');
    input?.focus();
    input?.select();
  }

  function fail(next: FormError) {
    setError(next);
    // Depois da renderização do erro (o campo ganha aria-invalid).
    window.requestAnimationFrame(focusField);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (code.trim() === "") return fail({ message: CLASS_CODE_MESSAGES.required });
    const normalized = parseClassCode(code);
    if (!normalized) return fail({ message: CLASS_CODE_MESSAGES.format });
    setError(null);
    startTransition(async () => {
      let result: JoinClassActionResult;
      try {
        result = await joinClassAction({ code: normalized });
      } catch {
        fail({ message: JOIN_CLASS_MESSAGES.network });
        return;
      }
      if (result.ok && result.status === "joined") {
        setJoined(
          result.group ?? {
            name: result.className ?? "sua turma",
            emblemSymbol: null,
            emblemColor: null,
            members: null,
          },
        );
        return;
      }
      if (result.ok) {
        fail({
          message: result.sameClass
            ? JOIN_CLASS_MESSAGES.sameClass
            : alreadyMemberMessage(result.className),
          showMyClassLink: true,
        });
        return;
      }
      if (result.status === "rate_limited") {
        setBlocked(true);
        fail({ message: JOIN_CLASS_MESSAGES.rateLimited });
        return;
      }
      fail({
        message: result.status === "invalid_code" ? JOIN_CLASS_MESSAGES.invalid : result.message,
      });
    });
  }

  if (joined) {
    return (
      <Card
        variant="highlight"
        aria-labelledby="turma-entrou"
        className="flex flex-col items-center gap-3 text-center"
      >
        <div className="relative flex size-art-md items-center justify-center">
          <span aria-hidden="true" className="pointer-events-none absolute inset-0">
            <LottieEffect name="bit-confetti" size="md" reducedMotion="hide" />
          </span>
          <Emblem symbol={joined.emblemSymbol} color={joined.emblemColor} size="md" />
        </div>
        <h2 id="turma-entrou" ref={successRef} tabIndex={-1} className="type-h2 text-fg">
          Você entrou na {joined.name}!
        </h2>
        {joined.members !== null ? (
          <p className="type-body text-fg-muted">
            {joined.members} {joined.members === 1 ? "aluno" : "alunos"}
          </p>
        ) : null}
        <div className="flex w-full flex-col gap-2">
          <ButtonLink href="/ranking?aba=turmas&periodo=semana&modo=soma" fullWidth>
            Ver ranking da turma
          </ButtonLink>
          <ButtonLink href="/chat/turma" variant="secondary" fullWidth iconStart="message">
            Chat da turma
          </ButtonLink>
        </div>
      </Card>
    );
  }

  return (
    <form
      ref={formRef}
      onSubmit={submit}
      noValidate
      className="flex flex-col gap-(--bt-space-stack-md)"
    >
      <ClassCodeField
        value={code}
        onValueChange={(value) => {
          setCode(value);
          if (error && !blocked) setError(null);
        }}
        error={error?.message ?? null}
      />
      {error ? (
        <p role="alert" className="sr-only">
          {error.message}
        </p>
      ) : null}
      {error?.showMyClassLink ? (
        <Link href="/turma" className="self-start type-body-sm font-bold text-fg-brand underline">
          Ver minha turma
        </Link>
      ) : null}
      <Button type="submit" fullWidth loading={pending} disabled={blocked} data-join-button="">
        {pending ? "Entrando…" : "Entrar na turma"}
      </Button>
    </form>
  );
}
