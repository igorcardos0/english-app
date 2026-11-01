"use client";

import { useState } from "react";

import { RadioGroup } from "@/components/ui/radio-group";
import { TextField } from "@/components/ui/text-field";
import { addDays, formatDate, formatDateTime, isoDayInSaoPaulo } from "@/lib/admin/format";
import { SUSPENSION_MAX_DAYS, SUSPENSION_PRESETS } from "@/lib/admin/labels";
import {
  banUserAction,
  liftSuspensionAction,
  suspendUserAction,
  unbanUserAction,
} from "@/lib/admin/people-actions";
import type { ActionRule } from "@/lib/admin/rules";

import { ActionButton } from "./action-button";
import { ReasonConfirmDialog } from "./reason-confirm-dialog";
import { useAdminAction } from "./use-admin-action";

type Preset = (typeof SUSPENSION_PRESETS)[number]["value"];

/** Fim da suspensão: N dias a partir de agora, ou 23:59 (Brasília) da data escolhida. */
export function suspensionUntil(
  preset: Preset,
  date: string,
  now: Date = new Date(),
): string | null {
  if (preset === "date") {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
    const until = new Date(`${date}T23:59:00-03:00`);
    const max = now.getTime() + SUSPENSION_MAX_DAYS * 86_400_000;
    if (Number.isNaN(until.getTime()) || until.getTime() <= now.getTime() || until.getTime() > max)
      return null;
    return until.toISOString();
  }
  const days = SUSPENSION_PRESETS.find((p) => p.value === preset)?.days ?? 1;
  return new Date(now.getTime() + days * 86_400_000).toISOString();
}

export type ModerationDoneKind = "suspend" | "ban";

type Props = {
  user: { id: string; name: string };
  rules: { suspend: ActionRule; liftSuspension: ActionRule; ban: ActionRule; unban: ActionRule };
  /** Copy do Toast: Pessoas ("{nome} está com o chat suspenso…") ou Moderação ("Chat de {nome} suspenso…"). */
  context?: "people" | "moderation";
  /** Depois de suspender/banir (Moderação: marca as denúncias como resolvidas com o mesmo motivo). */
  onDone?: (kind: ModerationDoneKind, reason: string) => Promise<void> | void;
};

/**
 * Suspender chat / tirar suspensão / banir / reativar — compartilhado por Pessoas e Moderação (sem duplicar
 * a lógica). Ban e reativação em duas camadas no servidor (SR-FE-17); o Toast avisa se a 2ª falhou.
 */
export function UserModerationActions({ user, rules, context = "people", onDone }: Props) {
  const { run, pending, toast } = useAdminAction();
  const [dialog, setDialog] = useState<null | "suspend" | "lift" | "ban" | "unban">(null);
  const [preset, setPreset] = useState<Preset>("1");
  const [date, setDate] = useState("");
  const today = isoDayInSaoPaulo();
  const until = suspensionUntil(preset, date);

  async function lift(fromUndo = false) {
    const result = await run(() => liftSuspensionAction({ userId: user.id }));
    if (result.ok) {
      toast.show(fromUndo ? "Ação desfeita." : `Suspensão de ${user.name} encerrada.`);
      return true;
    }
    return false;
  }

  async function unban(fromUndo = false) {
    const result = await run(() => unbanUserAction({ userId: user.id }));
    if (!result.ok) return false;
    if (!result.data.loginUnblocked) {
      toast.show(
        `Conta de ${user.name} reativada no app, mas o login continua bloqueado. Tente reativar de novo.`,
        { variant: "error" },
      );
    } else {
      toast.show(fromUndo ? "Ação desfeita." : `Conta de ${user.name} reativada.`);
    }
    return true;
  }

  return (
    <>
      <ActionButton
        label="Suspender chat"
        rule={rules.suspend}
        glyph="timer"
        onClick={() => setDialog("suspend")}
      />
      {rules.liftSuspension.enabled ? (
        <ActionButton
          label="Tirar suspensão"
          rule={rules.liftSuspension}
          glyph="undo"
          onClick={() => setDialog("lift")}
        />
      ) : null}
      {rules.unban.enabled ? (
        <ActionButton
          label="Reativar conta"
          rule={rules.unban}
          glyph="undo"
          onClick={() => setDialog("unban")}
        />
      ) : (
        <ActionButton
          label="Banir"
          rule={rules.ban}
          glyph="block"
          variant="danger"
          onClick={() => setDialog("ban")}
        />
      )}

      <ReasonConfirmDialog
        open={dialog === "suspend"}
        onCancel={() => setDialog(null)}
        title={`Suspender o chat de ${user.name}?`}
        description="A pessoa continua estudando, mas não envia mensagens."
        confirmLabel="Suspender"
        reasonLabel="Motivo (a pessoa verá este texto)"
        loading={pending}
        extraValid={until !== null}
        onConfirm={async (reason) => {
          if (!until) return false;
          const result = await run(() => suspendUserAction({ userId: user.id, until, reason }));
          if (!result.ok) return false;
          setDialog(null);
          const when = formatDateTime(until);
          toast.show(
            context === "moderation"
              ? `Chat de ${user.name} suspenso até ${when}.`
              : `${user.name} está com o chat suspenso até ${when}.`,
            { action: { label: "Desfazer", onClick: () => void lift(true) } },
          );
          await onDone?.("suspend", reason);
          return true;
        }}
      >
        <RadioGroup
          name="prazo-suspensao"
          legend="Prazo"
          options={SUSPENSION_PRESETS.map((p) => ({ value: p.value, label: p.label }))}
          value={preset}
          onValueChange={setPreset}
        />
        {preset === "date" ? (
          <TextField
            type="date"
            label="Suspender até"
            value={date}
            min={addDays(today, 1)}
            max={addDays(today, SUSPENSION_MAX_DAYS - 1)}
            onChange={(event) => setDate(event.target.value)}
            error={
              date && !until ? `Escolha uma data entre amanhã e ${SUSPENSION_MAX_DAYS} dias.` : null
            }
            help={until ? `O chat volta em ${formatDate(until)}.` : undefined}
          />
        ) : null}
      </ReasonConfirmDialog>

      <ReasonConfirmDialog
        open={dialog === "lift"}
        onCancel={() => setDialog(null)}
        title={`Tirar a suspensão de ${user.name}?`}
        description="A pessoa volta a enviar mensagens na hora."
        confirmLabel="Tirar suspensão"
        confirmVariant="primary"
        withReason={false}
        loading={pending}
        onConfirm={async () => {
          const ok = await lift();
          if (ok) setDialog(null);
          return ok;
        }}
      />

      <ReasonConfirmDialog
        open={dialog === "ban"}
        onCancel={() => setDialog(null)}
        title={`Banir ${user.name}?`}
        description="A pessoa perde o acesso ao app até você reativar a conta."
        confirmLabel="Banir"
        reasonLabel="Motivo (a pessoa verá este texto)"
        loading={pending}
        onConfirm={async (reason) => {
          const result = await run(() => banUserAction({ userId: user.id, reason }));
          if (!result.ok) return false;
          setDialog(null);
          if (result.data.loginBlocked) {
            toast.show(`Conta de ${user.name} banida.`, {
              action: { label: "Desfazer", onClick: () => void unban(true) },
            });
          } else {
            toast.show(
              `Conta de ${user.name} banida no app, mas o bloqueio de login falhou. Reative e banir de novo para tentar outra vez.`,
              { variant: "error" },
            );
          }
          await onDone?.("ban", reason);
          return true;
        }}
      />

      <ReasonConfirmDialog
        open={dialog === "unban"}
        onCancel={() => setDialog(null)}
        title={`Reativar a conta de ${user.name}?`}
        description="A pessoa volta a entrar no app e a usar o chat."
        confirmLabel="Reativar"
        confirmVariant="primary"
        withReason={false}
        loading={pending}
        onConfirm={async () => {
          const ok = await unban();
          if (ok) setDialog(null);
          return ok;
        }}
      />
    </>
  );
}
