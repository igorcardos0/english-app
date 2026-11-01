"use client";

import { useRouter } from "next/navigation";
import { useActionState, useId, useState, useTransition } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ErrorState } from "@/components/ui/empty-state";
import { IconButton } from "@/components/ui/icon-button";
import { Skeleton, SkeletonBlock } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import {
  disableTotpAction,
  startTotpEnrollmentAction,
  verifyTotpEnrollmentAction,
  type VerifyTotpState,
} from "@/lib/auth/mfa-actions";
import { enrollTotpVerifySchema, type EnrollTotpField } from "@/lib/validation/auth";
import { IDLE_FORM_STATE } from "@/lib/validation/form";

import { FormAlert, FormAnnouncer } from "./auth-card";
import { TotpCodeInput } from "./mfa-challenge-form";
import { useValidatedForm } from "./use-validated-form";

type Enrollment = { factorId: string; qrCode: string; secret: string };

const FIELDS: readonly EnrollTotpField[] = ["code"];
const ENABLED_TOAST = "Verificação em duas etapas ativada.";
const DISABLED_TOAST = "Verificação em duas etapas desativada.";

/** "ABCDEFGH…" → "ABCD EFGH …" (exibição) e rótulo soletrado para leitor de tela. */
function groupKey(secret: string): { visual: string; spoken: string } {
  const groups = secret.match(/.{1,4}/g) ?? [];
  return {
    visual: groups.join(" "),
    spoken: groups.map((group) => group.split("").join(" ")).join(", "),
  };
}

/**
 * Verificação em duas etapas do admin (auth.md › Ativar verificação em duas etapas; modelo.md §15.4).
 * Ativar: `mfa.enroll` → QR + chave → 1º código → aal2 → Toast e volta para `?voltar=` (padrão Configurações).
 * Desativar: ConfirmDialog com o código atual → `mfa.unenroll`.
 */
export function MfaSettings({
  verifiedFactorId,
  voltar,
}: {
  verifiedFactorId: string | null;
  voltar: string | null;
}) {
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [startError, setStartError] = useState<string | null>(null);
  const [starting, startEnrollment] = useTransition();
  const active = verifiedFactorId !== null;

  function begin() {
    setStartError(null);
    startEnrollment(async () => {
      try {
        const result = await startTotpEnrollmentAction();
        if (result.ok) setEnrollment(result);
        else setStartError(result.message);
      } catch {
        setStartError("Não deu para gerar o código. Tente de novo.");
      }
    });
  }

  return (
    <Card aria-labelledby="mfa-titulo" className="flex flex-col gap-(--bt-space-stack-md)">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <CardTitle id="mfa-titulo">Verificação em duas etapas</CardTitle>
        {active ? (
          <Badge variant="success" glyph="check">
            Ativada
          </Badge>
        ) : (
          <Badge variant="warning" glyph="warning">
            Desativada
          </Badge>
        )}
      </div>
      <p className="type-body text-fg-muted">
        Além da senha, peça um código do seu app autenticador para entrar. Recomendado para a conta
        de administração.
      </p>

      {active ? (
        <DisableTotp factorId={verifiedFactorId} />
      ) : enrollment ? (
        <EnrollTotp enrollment={enrollment} voltar={voltar} onRestart={begin} />
      ) : starting ? (
        <Skeleton label="Gerando o código…">
          <SkeletonBlock className="size-44 self-center" />
        </Skeleton>
      ) : startError ? (
        <ErrorState
          headingLevel={3}
          title="Não deu para gerar o código"
          description={startError}
          action={
            <Button variant="secondary" iconStart="refresh" onClick={begin}>
              Tentar de novo
            </Button>
          }
        />
      ) : (
        <Button onClick={begin} iconStart="shield">
          Ativar
        </Button>
      )}
    </Card>
  );
}

function EnrollTotp({
  enrollment,
  voltar,
  onRestart,
}: {
  enrollment: Enrollment;
  voltar: string | null;
  onRestart: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const [state, formAction, pending] = useActionState<VerifyTotpState, FormData>(
    async (previous, formData) => {
      const result = await verifyTotpEnrollmentAction(previous, formData);
      if (result.status === "success" && result.redirectTo) {
        toast.show(ENABLED_TOAST, { variant: "success" });
        router.replace(result.redirectTo);
        router.refresh();
      }
      return result;
    },
    IDLE_FORM_STATE,
  );
  const [form, bindForm] = useValidatedForm<EnrollTotpField>({
    schema: enrollTotpVerifySchema,
    fields: FIELDS,
    initialValues: { code: "", factorId: enrollment.factorId, voltar: voltar ?? "" },
    state,
  });
  const alertId = useId();
  const key = groupKey(enrollment.secret);

  function copyKey() {
    navigator.clipboard
      .writeText(enrollment.secret)
      .then(() => toast.show("Chave copiada.", { variant: "success" }))
      .catch(() => toast.show("Não deu para copiar. Tente de novo.", { variant: "error" }));
  }

  return (
    <div className="flex flex-col gap-(--bt-space-stack-md)">
      <ol className="flex list-decimal flex-col gap-(--bt-space-stack-md) pl-6 type-body text-fg">
        <li>Abra seu app autenticador</li>
        <li>
          <div className="flex flex-col gap-3">
            <span>Escaneie o código</span>
            {/* QR em data URI do Auth (img-src data: liberado na CSP); fundo sempre claro para a leitura. */}
            <span className="inline-flex self-start rounded-md bg-decor-cloud p-2">
              {/* eslint-disable-next-line @next/next/no-img-element -- data URI SVG gerado pelo Supabase Auth; não passa pelo otimizador */}
              <img
                src={enrollment.qrCode}
                width={176}
                height={176}
                alt="Código QR para o app autenticador. Se não puder escanear, use a chave abaixo."
                className="block size-44"
              />
            </span>
            <span className="type-body-sm text-fg-muted">
              Não consegue escanear? Use esta chave:
            </span>
            <span className="flex items-center gap-2">
              <code className="min-w-0 type-number break-all text-fg">
                <span aria-hidden="true">{key.visual}</span>
                <span className="sr-only">{key.spoken}</span>
              </code>
              <IconButton label="Copiar chave" glyph="copy" onClick={copyKey} />
            </span>
          </div>
        </li>
        <li>Digite o código de 6 dígitos</li>
      </ol>
      <form
        ref={bindForm}
        action={formAction}
        onSubmit={form.handleSubmit}
        noValidate
        aria-describedby={alertId}
        className="flex flex-col gap-(--bt-space-stack-md)"
      >
        <input type="hidden" name="factorId" value={enrollment.factorId} />
        {voltar ? <input type="hidden" name="voltar" value={voltar} /> : null}
        <TotpCodeInput
          value={String(form.values.code)}
          onChange={(value) => form.setValue("code", value)}
          onBlur={() => form.handleBlur("code")}
          error={form.errors.code}
          readOnly={pending}
        />
        <FormAlert id={alertId} message={form.generalMessage} />
        <FormAnnouncer message={form.announcement} />
        <Button type="submit" fullWidth loading={pending}>
          Confirmar e ativar
        </Button>
        <Button variant="ghost" fullWidth onClick={onRestart} disabled={pending}>
          Gerar outro código
        </Button>
      </form>
    </div>
  );
}

function DisableTotp({ factorId }: { factorId: string }) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startDisabling] = useTransition();
  const ready = /^\d{6}$/.test(code.replace(/\s+/g, ""));

  function confirm() {
    setError(null);
    startDisabling(async () => {
      try {
        const result = await disableTotpAction({ factorId, code });
        if (result.ok) {
          setOpen(false);
          toast.show(DISABLED_TOAST, { variant: "success" });
          router.refresh();
        } else {
          setError(result.message);
          setCode("");
        }
      } catch {
        setError("Algo deu errado. Tente de novo.");
      }
    });
  }

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)} aria-haspopup="dialog">
        Desativar
      </Button>
      <ConfirmDialog
        open={open}
        onCancel={() => {
          setOpen(false);
          setCode("");
          setError(null);
        }}
        onConfirm={confirm}
        loading={pending}
        confirmDisabled={!ready}
        title="Desativar a verificação em duas etapas?"
        description="Sua conta fica protegida só pela senha."
        confirmLabel="Desativar"
      >
        <TotpCodeInput
          label="Código atual"
          name="currentCode"
          value={code}
          onChange={setCode}
          error={error ?? undefined}
          readOnly={pending}
        />
      </ConfirmDialog>
    </>
  );
}
