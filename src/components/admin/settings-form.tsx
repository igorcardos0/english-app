"use client";

import { useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { InlineAlert } from "@/components/ui/inline-alert";
import { RadioGroup } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import { TextField } from "@/components/ui/text-field";
import type { AdminActionResult } from "@/lib/admin/action-result";
import { daysBetween, formatDate, isoDayInSaoPaulo } from "@/lib/admin/format";
import { updateSettingsAction } from "@/lib/admin/settings-actions";

import { ReasonConfirmDialog } from "./reason-confirm-dialog";
import { useAdminAction } from "./use-admin-action";
import { useUnsavedGuard } from "./use-unsaved-guard";

export type SettingsValues = {
  seasonStart: string;
  seasonEnd: string;
  defaultDailyGoal: 5 | 10 | 15;
  perMinute: number;
  perDay: number;
  maxLength: number;
  tutorEnabled: boolean;
};

/** Mesmas faixas das CHECKs de `settings` (1..60 por minuto, 10..2000 por dia). */
export function chatLimitErrors(
  perMinute: string,
  perDay: string,
): { perMinute?: string; perDay?: string } {
  const errors: { perMinute?: string; perDay?: string } = {};
  const m = Number(perMinute);
  const d = Number(perDay);
  if (!/^\d+$/.test(perMinute) || m < 1 || m > 60) errors.perMinute = "Use um número entre 1 e 60.";
  if (!/^\d+$/.test(perDay) || d < 10 || d > 2000)
    errors.perDay = "Use um número entre 10 e 2.000.";
  else if (!errors.perMinute && d <= m)
    errors.perDay = "O limite por dia precisa ser maior que o por minuto.";
  return errors;
}

export function seasonErrors(start: string, end: string): { start?: string; end?: string } {
  if (!start || !end) return { end: "Informe as duas datas." };
  const length = daysBetween(start, end);
  if (length <= 0) return { end: "O fim precisa ser depois do início." };
  if (length < 6) return { end: "A temporada precisa ter pelo menos 7 dias." };
  return {};
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <Card
      as="section"
      aria-labelledby={`${id}-titulo`}
      id={id}
      className="flex scroll-mt-6 flex-col gap-4"
    >
      <h2 id={`${id}-titulo`} className="type-h3 text-fg">
        {title}
      </h2>
      {children}
    </Card>
  );
}

/** Admin › Configurações (configuracoes.md): 4 Cards, cada um com o seu "Salvar" (só com alteração). */
export function SettingsForm({
  initial,
  aiAvailable,
  usingDefaults,
}: {
  initial: SettingsValues;
  aiAvailable: boolean;
  usingDefaults: boolean;
}) {
  const { run, pending, toast } = useAdminAction();
  const [saved, setSaved] = useState(initial);
  const [seasonStart, setSeasonStart] = useState(initial.seasonStart);
  const [seasonEnd, setSeasonEnd] = useState(initial.seasonEnd);
  const [goal, setGoal] = useState<"5" | "10" | "15">(
    String(initial.defaultDailyGoal) as "5" | "10" | "15",
  );
  const [perMinute, setPerMinute] = useState(String(initial.perMinute));
  const [perDay, setPerDay] = useState(String(initial.perDay));
  const [cardError, setCardError] = useState<
    Partial<Record<"season" | "goal" | "chat" | "tutor", string>>
  >({});
  const [seasonTouched, setSeasonTouched] = useState(false);
  const [chatTouched, setChatTouched] = useState(false);
  const [confirm, setConfirm] = useState<null | "season" | "tutor">(null);

  const seasonDirty = seasonStart !== saved.seasonStart || seasonEnd !== saved.seasonEnd;
  const goalDirty = Number(goal) !== saved.defaultDailyGoal;
  const chatDirty = perMinute !== String(saved.perMinute) || perDay !== String(saved.perDay);
  const dirtyName = seasonDirty
    ? "a temporada"
    : goalDirty
      ? "a meta diária"
      : chatDirty
        ? "os limites do chat"
        : null;
  const guard = useUnsavedGuard(dirtyName !== null, dirtyName ?? "");

  const season = seasonErrors(seasonStart, seasonEnd);
  const chat = chatLimitErrors(perMinute, perDay);
  const today = isoDayInSaoPaulo();
  const seasonActive = saved.seasonStart <= today && today <= saved.seasonEnd;
  const daysLeft = seasonActive ? daysBetween(today, saved.seasonEnd) + 1 : 0;

  async function save(
    section: "season" | "goal" | "chat" | "tutor",
    payload: object,
    success: string,
  ) {
    setCardError((current) => ({ ...current, [section]: undefined }));
    const result: AdminActionResult = await run(
      () => updateSettingsAction({ section, ...payload }),
      {
        silentError: true,
      },
    );
    if (!result.ok) {
      if (result.mfaRequired) return false;
      setCardError((current) => ({
        ...current,
        [section]: `Não deu para salvar. Nada foi alterado. ${result.message}`,
      }));
      return false;
    }
    toast.show(success);
    return true;
  }

  return (
    <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_12rem] lg:items-start lg:gap-6">
      <div className="flex min-w-0 flex-col gap-4">
        {usingDefaults ? (
          <InlineAlert variant="info">Valores padrão. Salve para confirmar.</InlineAlert>
        ) : null}

        <Section id="temporada" title="Temporada do ranking">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              type="date"
              label="Início"
              value={seasonStart}
              onChange={(e) => setSeasonStart(e.target.value)}
              onBlur={() => setSeasonTouched(true)}
              error={seasonTouched ? season.start : null}
            />
            <TextField
              type="date"
              label="Fim"
              value={seasonEnd}
              onChange={(e) => setSeasonEnd(e.target.value)}
              onBlur={() => setSeasonTouched(true)}
              error={seasonTouched ? season.end : null}
            />
          </div>
          <p className="type-body-sm text-fg-muted">
            {seasonActive
              ? `Temporada atual: ${daysLeft} ${daysLeft === 1 ? "dia restante" : "dias restantes"}`
              : "Nenhuma temporada ativa."}
          </p>
          {cardError.season ? (
            <InlineAlert variant="danger" role="alert">
              {cardError.season}
            </InlineAlert>
          ) : null}
          <Button
            className="w-full sm:w-auto sm:self-start"
            disabled={!seasonDirty}
            onClick={() => {
              setSeasonTouched(true);
              if (!season.start && !season.end) setConfirm("season");
            }}
          >
            Salvar temporada
          </Button>
        </Section>

        <Section id="meta" title="Meta diária padrão">
          <RadioGroup
            name="meta-padrao"
            legend="Minutos por dia"
            hideLegend
            layout="inline"
            options={[
              { value: "5", label: "5 min" },
              { value: "10", label: "10 min" },
              { value: "15", label: "15 min" },
            ]}
            value={goal}
            onValueChange={setGoal}
          />
          <p className="type-body-sm text-fg-muted">
            Vale para quem ainda vai fazer o onboarding. Quem já escolheu continua com a própria
            meta.
          </p>
          {cardError.goal ? (
            <InlineAlert variant="danger" role="alert">
              {cardError.goal}
            </InlineAlert>
          ) : null}
          <Button
            className="w-full sm:w-auto sm:self-start"
            disabled={!goalDirty}
            loading={pending && goalDirty}
            onClick={async () => {
              const value = Number(goal) as 5 | 10 | 15;
              if (await save("goal", { defaultDailyGoal: value }, "Meta padrão salva.")) {
                setSaved((s) => ({ ...s, defaultDailyGoal: value }));
              }
            }}
          >
            Salvar meta
          </Button>
        </Section>

        <Section id="chat" title="Limites do chat">
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => event.preventDefault()}
            noValidate
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                type="number"
                inputMode="numeric"
                label="Mensagens por minuto"
                min={1}
                max={60}
                value={perMinute}
                onChange={(e) => setPerMinute(e.target.value)}
                onBlur={() => setChatTouched(true)}
                error={chatTouched ? chat.perMinute : null}
              />
              <TextField
                type="number"
                inputMode="numeric"
                label="Mensagens por dia"
                min={10}
                max={2000}
                value={perDay}
                onChange={(e) => setPerDay(e.target.value)}
                onBlur={() => setChatTouched(true)}
                error={chatTouched ? chat.perDay : null}
              />
            </div>
          </form>
          <p className="type-body-sm text-fg-muted">
            Tamanho máximo: {saved.maxLength} caracteres (fixo)
          </p>
          {cardError.chat ? (
            <InlineAlert variant="danger" role="alert">
              {cardError.chat}
            </InlineAlert>
          ) : null}
          <Button
            className="w-full sm:w-auto sm:self-start"
            disabled={!chatDirty}
            loading={pending && chatDirty}
            onClick={async () => {
              setChatTouched(true);
              if (chat.perMinute || chat.perDay) return;
              const values = { perMinute: Number(perMinute), perDay: Number(perDay) };
              if (await save("chat", values, "Limites do chat salvos.")) {
                setSaved((s) => ({ ...s, ...values }));
              }
            }}
          >
            Salvar limites
          </Button>
        </Section>

        <Section id="tutor" title="Tutor de IA">
          <div className="-mx-4">
            <Switch
              label="Mostrar o tutor para os alunos"
              description={
                aiAvailable
                  ? undefined
                  : 'A chave de IA não está configurada no servidor. O tutor continua "Em breve".'
              }
              checked={saved.tutorEnabled}
              disabled={(!aiAvailable && !saved.tutorEnabled) || pending}
              onCheckedChange={async (next) => {
                if (next) {
                  setConfirm("tutor");
                  return;
                }
                if (await save("tutor", { enabled: false }, "Tutor de IA desligado.")) {
                  setSaved((s) => ({ ...s, tutorEnabled: false }));
                }
              }}
            />
          </div>
          {cardError.tutor ? (
            <InlineAlert variant="danger" role="alert">
              {cardError.tutor}
            </InlineAlert>
          ) : null}
        </Section>
      </div>

      <nav aria-label="Nesta página" className="sticky top-6 hidden flex-col gap-1 lg:flex">
        <p className="type-label text-fg-muted">Nesta página</p>
        <a href="#temporada" className="py-1 type-body-sm text-fg">
          Temporada
        </a>
        <a href="#meta" className="py-1 type-body-sm text-fg">
          Meta diária
        </a>
        <a href="#chat" className="py-1 type-body-sm text-fg">
          Chat
        </a>
        <a href="#tutor" className="py-1 type-body-sm text-fg">
          Tutor de IA
        </a>
      </nav>

      <ReasonConfirmDialog
        open={confirm === "season"}
        onCancel={() => setConfirm(null)}
        title="Salvar a temporada?"
        description={`Mudar as datas recalcula o ranking da temporada para todos. De ${formatDate(saved.seasonStart)}–${formatDate(saved.seasonEnd)} para ${formatDate(seasonStart)}–${formatDate(seasonEnd)}.`}
        confirmLabel="Salvar"
        confirmVariant="primary"
        reasonOptional
        loading={pending}
        onConfirm={async (reason) => {
          if (await save("season", { seasonStart, seasonEnd, reason }, "Temporada salva.")) {
            setSaved((s) => ({ ...s, seasonStart, seasonEnd }));
          }
          setConfirm(null);
          return true;
        }}
      />
      <ReasonConfirmDialog
        open={confirm === "tutor"}
        onCancel={() => setConfirm(null)}
        title="Ligar o tutor de IA?"
        description="Cada conversa tem custo na API de IA, com limite diário por aluno."
        confirmLabel="Ligar tutor"
        confirmVariant="primary"
        reasonOptional
        loading={pending}
        onConfirm={async (reason) => {
          if (await save("tutor", { enabled: true, reason }, "Tutor de IA ligado.")) {
            setSaved((s) => ({ ...s, tutorEnabled: true }));
          }
          setConfirm(null);
          return true;
        }}
      />
      {guard}
    </div>
  );
}
