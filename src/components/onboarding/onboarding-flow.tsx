"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";

import { Avatar } from "@/components/ui/avatar";
import { AvatarPicker } from "@/components/ui/avatar-picker";
import { BrandImage, Mascot, type MascotPose } from "@/components/ui/brand-image";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { IconButton } from "@/components/ui/icon-button";
import { InlineAlert } from "@/components/ui/inline-alert";
import { RadioGroup } from "@/components/ui/radio-group";
import { TextField } from "@/components/ui/text-field";
import { useToast } from "@/components/ui/toast";
import { IosInstallSteps } from "@/components/pwa/ios-install-steps";
import { rememberPushDeclined } from "@/components/push/push-declines";
import { usePushReminder } from "@/components/push/use-push-reminder";
import { joinClassAction, type JoinClassActionResult } from "@/lib/classes/actions";
import { validateClassCode } from "@/lib/classes/code";
import { updateProfileAction } from "@/lib/profile/actions";
import {
  DISPLAY_NAME_MAX,
  validateDisplayName,
  type DailyGoalMinutes,
} from "@/lib/profile/display-name";
import { cn } from "@/lib/utils/cn";

import { ClassCodeField } from "./class-code-field";
import { StepProgress } from "./step-progress";
import {
  canOfferInstall,
  promptInstall,
  rememberInstallDeclined,
  useInstallSupport,
  type InstallSupport,
} from "./use-install-support";

type Step = 1 | 2 | 3 | 4 | 5 | 6 | "fim";
const TOTAL_STEPS = 6;
const STEP_FORM_ID = "passo-form";
const SAVE_FAILED = "Não deu para salvar. Verifique sua conexão e tente de novo.";

const POSES: Record<Step, MascotPose> = {
  1: "front",
  2: "three-quarter",
  3: "happy",
  4: "thinking",
  5: "excited",
  6: "streak-on-fire",
  fim: "trophy",
};

const GOAL_OPTIONS = [
  { value: "5", minutes: "5 min", spoken: "5 minutos por dia,", level: "Leve" },
  { value: "10", minutes: "10 min", spoken: "10 minutos por dia,", level: "Regular" },
  { value: "15", minutes: "15 min", spoken: "15 minutos por dia,", level: "Puxado" },
].map((option) => ({
  value: option.value,
  label: (
    <>
      <span aria-hidden="true">{option.minutes}</span>
      <span className="sr-only">{option.spoken}</span>
    </>
  ),
  description: option.level,
}));

function parseStep(raw: string | null): Step {
  if (raw === "fim") return "fim";
  const value = Number(raw);
  return Number.isInteger(value) && value >= 1 && value <= TOTAL_STEPS ? (value as Step) : 1;
}

type JoinedClass = Extract<JoinClassActionResult, { ok: true }>;

export type OnboardingFlowProps = {
  initialName: string;
  initialAvatar: string;
  initialGoal: DailyGoalMinutes;
  /** Código de turma já validado (`?codigo=` do cadastro). */
  classCode: string | null;
  /** `?foco=codigo`: abre o passo 4 com o foco no campo. */
  focusCode: boolean;
};

/**
 * Onboarding em 6 passos (onboarding.md, RF-03), modo foco. O passo fica na URL (`?passo=1..6|fim`, via
 * `history.pushState` — o Voltar do navegador também anda entre passos); cada "Continuar" salva o passo com
 * `updateProfileAction`. O fim marca `completeOnboarding` e vai para o Início.
 */
export function OnboardingFlow({
  initialName,
  initialAvatar,
  initialGoal,
  classCode,
  focusCode,
}: OnboardingFlowProps) {
  const router = useRouter();
  const toast = useToast();
  const searchParams = useSearchParams();
  const step = parseStep(searchParams.get("passo"));
  const install = useInstallSupport();
  const reminder = usePushReminder();
  const [reminderNote, setReminderNote] = useState<"denied" | null>(null);

  const [saving, startSaving] = useTransition();
  const [joining, startJoining] = useTransition();
  const [name, setName] = useState(initialName);
  const [nameError, setNameError] = useState<string | null>(null);
  const [nameSubmitted, setNameSubmitted] = useState(false);
  const [avatar, setAvatar] = useState(initialAvatar);
  const [goal, setGoal] = useState<DailyGoalMinutes>(initialGoal);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [code, setCode] = useState(classCode ?? "");
  const [codeError, setCodeError] = useState<string | null>(null);
  const [joined, setJoined] = useState<JoinedClass | null>(null);
  const [installState, setInstallState] = useState<"idle" | "installing" | "installed">("idle");

  const headingRef = useRef<HTMLHeadingElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const shownStep = useRef<Step>(step);

  const offerInstall = canOfferInstall(install) || installState === "installed";

  function navigate(target: Step, replace = false) {
    const params = new URLSearchParams({ passo: String(target) });
    if (classCode) params.set("codigo", classCode);
    else if (focusCode) params.set("foco", "codigo");
    const url = `/onboarding?${params.toString()}`;
    if (replace) window.history.replaceState(null, "", url);
    else window.history.pushState(null, "", url);
  }

  function nextOf(current: Step): Step {
    switch (current) {
      case 1:
        return 2;
      case 2:
        return 3;
      case 3:
        return 4;
      case 4:
        return offerInstall ? 5 : 6;
      case 5:
        return 6;
      default:
        return "fim";
    }
  }

  function previousOf(current: Step): Step {
    switch (current) {
      case 2:
        return 1;
      case 3:
        return 2;
      case 4:
        return 3;
      case 5:
        return 4;
      case 6:
        return offerInstall ? 5 : 4;
      case "fim":
        return 6;
      default:
        return 1;
    }
  }

  function focusField(fieldName: string) {
    const field = contentRef.current?.querySelector<HTMLElement>(`[name="${fieldName}"]`);
    field?.focus();
  }

  // Foco no h1 a cada troca de passo (no passo 4 com código: no botão "Entrar na turma"; com foco=codigo: no campo).
  useEffect(() => {
    if (shownStep.current === step) return;
    shownStep.current = step;
    if (step === 4 && classCode) {
      contentRef.current?.querySelector<HTMLElement>("[data-join-button]")?.focus();
    } else if (step === 4 && focusCode) {
      contentRef.current?.querySelector<HTMLElement>('[name="code"]')?.focus();
    } else {
      headingRef.current?.focus();
    }
  }, [step, classCode, focusCode]);

  // Passo 5 sem nada a oferecer neste aparelho (instalado ou sem suporte): pula para o 6.
  useEffect(() => {
    if (step === 5 && install !== "unknown" && !offerInstall) navigate(6, true);
  });

  function save(patch: Record<string, unknown>, onDone: () => void) {
    setSaveError(null);
    startSaving(async () => {
      let result: Awaited<ReturnType<typeof updateProfileAction>>;
      try {
        result = await updateProfileAction(patch);
      } catch {
        setSaveError(SAVE_FAILED);
        return;
      }
      if (result.ok) {
        onDone();
      } else if (result.field === "displayName") {
        setNameError(result.message);
        if (step !== 1) navigate(1);
        else focusField("displayName");
      } else {
        setSaveError(result.message || SAVE_FAILED);
      }
    });
  }

  function submitName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNameSubmitted(true);
    const parsed = validateDisplayName(name);
    if (!parsed.success) {
      setNameError(parsed.message);
      focusField("displayName");
      return;
    }
    setNameError(null);
    save({ displayName: parsed.data }, () => navigate(2));
  }

  function submitJoin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = validateClassCode(code);
    if (!parsed.success) {
      setCodeError(parsed.message);
      focusField("code");
      return;
    }
    setCodeError(null);
    startJoining(async () => {
      let result: JoinClassActionResult;
      try {
        result = await joinClassAction({ code: parsed.data });
      } catch {
        setCodeError("Sem conexão com a internet. Verifique sua rede e tente de novo.");
        return;
      }
      if (result.ok) {
        setJoined(result);
      } else {
        setCodeError(result.message);
        focusField("code");
      }
    });
  }

  function skip() {
    setSaveError(null);
    if (step === 4) {
      setCode("");
      setCodeError(null);
    }
    if (step === 5) rememberInstallDeclined();
    if (step === 6 && reminder.status !== "on") rememberPushDeclined();
    navigate(nextOf(step));
  }

  async function installApp() {
    setInstallState("installing");
    const accepted = await promptInstall();
    if (accepted) {
      setInstallState("installed");
      return;
    }
    setInstallState("idle");
    rememberInstallDeclined();
    navigate(6);
  }

  function copyInstallLink() {
    const link = `${window.location.origin}/`;
    navigator.clipboard
      .writeText(link)
      .then(() => toast.show("Link copiado.", { variant: "success" }))
      .catch(() => toast.show("Não deu para copiar. Tente de novo.", { variant: "error" }));
  }

  /** Passo 6: o pedido do navegador só acontece aqui, no toque em "Ativar lembrete" (SR-FE-22). */
  async function enableReminder() {
    const outcome = await reminder.enable();
    if (outcome === "on") {
      toast.show("Lembrete ativado. Até mais tarde!", { variant: "success" });
      navigate("fim");
    } else if (outcome === "denied") {
      setReminderNote("denied");
    } else if (outcome === "dismissed") {
      rememberPushDeclined(); // fechou o diálogo sem responder = "Agora não"
      navigate("fim");
    } else {
      toast.show("Não deu para ativar o lembrete. Tente de novo.", { variant: "error" });
    }
  }

  function finish() {
    const parsed = validateDisplayName(name);
    if (!parsed.success) {
      setNameError(parsed.message);
      navigate(1);
      return;
    }
    save(
      {
        displayName: parsed.data,
        avatarKey: avatar,
        dailyGoalMinutes: goal,
        completeOnboarding: true,
      },
      () => router.replace("/inicio"),
    );
  }

  const validName = validateDisplayName(name);
  const displayName = validName.success ? validName.data : name.trim();

  // ---------------------------------------------------------------------------------------------
  // Conteúdo de cada passo
  // ---------------------------------------------------------------------------------------------
  let title: ReactNode;
  let support: ReactNode = null;
  let body: ReactNode = null;
  let actions: ReactNode;

  const continueButton = (label = "Continuar") => (
    <Button type="submit" form={STEP_FORM_ID} fullWidth loading={saving}>
      {label}
    </Button>
  );

  switch (step) {
    case 1:
      title = "Como quer ser chamado?";
      support = "É o nome que aparece no ranking e no chat.";
      body = (
        <form id={STEP_FORM_ID} onSubmit={submitName} noValidate>
          <TextField
            label="Nome de exibição"
            name="displayName"
            placeholder="Ex.: Igor"
            autoComplete="nickname"
            autoCapitalize="words"
            maxLength={DISPLAY_NAME_MAX}
            showCounter
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              if (nameSubmitted) {
                const parsed = validateDisplayName(event.target.value);
                setNameError(parsed.success ? null : parsed.message);
              }
            }}
            error={nameError}
            readOnly={saving}
          />
        </form>
      );
      actions = continueButton();
      break;
    case 2:
      title = "Escolha seu avatar";
      support = "Você pode trocar depois no Perfil.";
      body = (
        <form
          id={STEP_FORM_ID}
          onSubmit={(event) => {
            event.preventDefault();
            save({ avatarKey: avatar }, () => navigate(3));
          }}
          className="flex flex-col items-center gap-(--bt-space-stack-md)"
        >
          <Avatar avatarKey={avatar} size="lg" name={displayName} />
          <AvatarPicker value={avatar} onValueChange={setAvatar} disabled={saving} />
        </form>
      );
      actions = continueButton();
      break;
    case 3:
      title = "Quanto tempo por dia?";
      support = "Conta o tempo jogando. O importante é não parar.";
      body = (
        <form
          id={STEP_FORM_ID}
          onSubmit={(event) => {
            event.preventDefault();
            save({ dailyGoalMinutes: goal }, () => navigate(4));
          }}
          className="flex flex-col gap-2"
        >
          <RadioGroup
            name="dailyGoalMinutes"
            legend="Meta diária"
            hideLegend
            options={GOAL_OPTIONS}
            value={String(goal) as "5" | "10" | "15"}
            onValueChange={(value) => setGoal(Number(value) as DailyGoalMinutes)}
            disabled={saving}
          />
          <p className="type-body-sm text-fg-muted">Você pode mudar quando quiser.</p>
        </form>
      );
      actions = continueButton();
      break;
    case 4:
      title = "Tem um código de turma?";
      support = "Se alguém passou um código, digite aqui. Se não, é só pular.";
      body = joined ? (
        <Card variant="highlight" className="flex flex-col gap-2" aria-live="polite">
          <p className="flex items-center gap-2 type-h3 text-fg">
            <Icon name="check" />
            {joined.status === "joined" ? (
              <span>
                Você entrou na <strong>{joined.className ?? "sua turma"}</strong>!
              </span>
            ) : (
              <span>{joined.message}</span>
            )}
          </p>
        </Card>
      ) : (
        <form onSubmit={submitJoin} noValidate className="flex flex-col gap-(--bt-space-stack-md)">
          <ClassCodeField
            value={code}
            onValueChange={(value) => {
              setCode(value);
              if (codeError) setCodeError(null);
            }}
            error={codeError}
            readOnly={joining}
          />
          <Button type="submit" variant="secondary" fullWidth loading={joining} data-join-button="">
            {joining ? "Entrando…" : "Entrar na turma"}
          </Button>
        </form>
      );
      actions = joined ? (
        <Button fullWidth onClick={() => navigate(nextOf(4))}>
          Continuar
        </Button>
      ) : (
        <Button variant="ghost" fullWidth onClick={skip} disabled={joining}>
          Pular
        </Button>
      );
      break;
    case 5:
      title = "Instale o BitEnglish";
      support = "Fica na tela inicial, abre mais rápido e o lembrete funciona melhor.";
      body = (
        <InstallStep
          support={install}
          installed={installState === "installed"}
          onCopyLink={copyInstallLink}
        />
      );
      actions =
        installState === "installed" ? (
          <Button fullWidth onClick={() => navigate(6)}>
            Continuar
          </Button>
        ) : (
          <>
            {install === "prompt" ? (
              <Button
                fullWidth
                iconStart="download"
                loading={installState === "installing"}
                onClick={() => void installApp()}
              >
                Instalar o app
              </Button>
            ) : null}
            {install === "ios-safari" ? (
              <Button fullWidth onClick={() => navigate(6)}>
                Já instalei
              </Button>
            ) : null}
            <Button variant="ghost" fullWidth onClick={skip}>
              Agora não
            </Button>
          </>
        );
      break;
    case 6: {
      title = "Quer um lembrete por dia?";
      support = "Um aviso no começo da noite se você ainda não jogou. Só isso, nada de spam.";
      const status = reminder.status;
      const canAsk = (status === "off" || status === "checking") && reminderNote === null;
      body = (
        <div className="flex flex-col gap-(--bt-space-stack-md)">
          <ReminderPreview />
          {status === "ios-needs-install" ? (
            <InlineAlert variant="info">
              <span className="flex flex-col gap-3">
                <span>
                  No iPhone, o lembrete só funciona com o app instalado. Instale primeiro e ative
                  depois em Perfil › Configurações.
                </span>
                <IosInstallSteps />
              </span>
            </InlineAlert>
          ) : null}
          {reminderNote === "denied" || status === "denied" ? (
            <InlineAlert variant="info" role="status">
              Tudo bem. Se mudar de ideia, libere as notificações nas configurações do navegador e
              ative em Perfil › Configurações.
            </InlineAlert>
          ) : null}
          {status === "unsupported" || status === "no-key" ? (
            <InlineAlert variant="info">
              Este navegador não permite lembretes. Você pode seguir sem ele.
            </InlineAlert>
          ) : null}
          {status === "on" ? (
            <InlineAlert variant="success" role="status">
              Lembrete ativado neste aparelho.
            </InlineAlert>
          ) : null}
        </div>
      );
      actions = canAsk ? (
        <>
          <Button
            fullWidth
            loading={reminder.busy}
            disabled={status === "checking"}
            onClick={() => void enableReminder()}
          >
            Ativar lembrete
          </Button>
          <Button variant="ghost" fullWidth onClick={skip} disabled={reminder.busy}>
            Agora não
          </Button>
        </>
      ) : (
        <Button fullWidth onClick={() => navigate("fim")}>
          {status === "ios-needs-install" ? "Entendi" : "Continuar"}
        </Button>
      );
      break;
    }
    default:
      title = `Tudo pronto, ${displayName}!`;
      support = "Sua primeira etapa tem 10 palavras e 3 jogos rápidos.";
      body = (
        <Card className="flex items-center gap-4">
          <Avatar avatarKey={avatar} size="md" />
          <dl className="grid min-w-0 gap-1 type-body-sm">
            <div className="flex gap-1">
              <dt className="text-fg-muted">Nome:</dt>
              <dd className="font-bold break-all text-fg">{displayName}</dd>
            </div>
            <div className="flex gap-1">
              <dt className="text-fg-muted">Meta:</dt>
              <dd className="font-bold text-fg">{goal} min por dia</dd>
            </div>
            {joined?.className ? (
              <div className="flex gap-1">
                <dt className="text-fg-muted">Turma:</dt>
                <dd className="font-bold text-fg">{joined.className}</dd>
              </div>
            ) : null}
          </dl>
        </Card>
      );
      actions = (
        <Button fullWidth loading={saving} onClick={finish}>
          Começar a primeira etapa
        </Button>
      );
  }

  const canSkip = step === 4 || step === 5 || step === 6;
  const pose = POSES[step];

  return (
    <div className="mx-auto flex w-full max-w-landing flex-1 justify-center gap-10 lg:items-center">
      <div aria-hidden="true" className="hidden shrink-0 lg:block">
        <Mascot pose={pose} size="lg" />
      </div>
      <div
        className={cn(
          "flex w-full max-w-dialog min-w-0 flex-1 flex-col md:flex-none",
          "md:rounded-(--bt-card-radius) md:border-hairline md:border-(--bt-card-border) md:bg-(--bt-card-bg) md:px-(--bt-card-padding) md:shadow-(--bt-card-shadow)",
        )}
      >
        <div className="flex items-center gap-3 py-2">
          {step === 1 ? (
            <span aria-hidden="true" className="size-touch-target shrink-0" />
          ) : (
            <IconButton
              label="Voltar ao passo anterior"
              glyph="arrow-left"
              onClick={() => navigate(previousOf(step))}
              disabled={saving}
            />
          )}
          {step === "fim" ? (
            <span className="flex-1" />
          ) : (
            <StepProgress current={step} total={TOTAL_STEPS} />
          )}
          {canSkip ? (
            <Button variant="ghost" size="sm" onClick={skip} disabled={joining}>
              Pular
            </Button>
          ) : (
            <span aria-hidden="true" className="w-16 shrink-0" />
          )}
        </div>

        <div ref={contentRef} className="flex flex-1 flex-col gap-(--bt-space-stack-lg) py-4">
          <Mascot pose={pose} size="md" className="self-center lg:hidden" />
          <div className="flex flex-col gap-2">
            <h1 ref={headingRef} tabIndex={-1} className="type-h1 text-fg">
              {title}
            </h1>
            {support ? <p className="type-body text-fg-muted">{support}</p> : null}
          </div>
          {body}
        </div>

        <div className="sticky bottom-0 -mx-gutter flex flex-col gap-3 bg-canvas px-gutter pt-3 pb-[calc(env(safe-area-inset-bottom)+var(--bt-space-4))] md:static md:mx-0 md:bg-transparent md:px-0 md:pb-(--bt-card-padding)">
          {saveError ? (
            <InlineAlert variant="danger" role="alert">
              {saveError}
            </InlineAlert>
          ) : null}
          {actions}
        </div>
      </div>
    </div>
  );
}

/** Passo 5 (pwa.md › InstallPrompt, variante embutida). */
function InstallStep({
  support,
  installed,
  onCopyLink,
}: {
  support: InstallSupport;
  installed: boolean;
  onCopyLink: () => void;
}) {
  if (installed) {
    return (
      <InlineAlert variant="success" role="status">
        App instalado! Você já pode abrir pela tela inicial.
      </InlineAlert>
    );
  }
  return (
    <div className="flex flex-col gap-(--bt-space-stack-md)">
      <div className="flex justify-center">
        <BrandImage
          src="/brand/logo/app-icon.svg"
          darkSrc="/brand/logo/app-icon-dark.svg"
          width={96}
          height={96}
        />
      </div>
      <ul className="flex flex-col gap-2 type-body text-fg">
        {[
          "Abre direto, sem procurar no navegador",
          "Ocupa pouco espaço",
          "No iPhone, é o jeito de receber o lembrete",
        ].map((benefit) => (
          <li key={benefit} className="flex items-start gap-2">
            <span className="mt-0.5 text-fg-success">
              <Icon name="check" />
            </span>
            {benefit}
          </li>
        ))}
      </ul>
      {support === "ios-safari" ? <IosInstallSteps /> : null}
      {support === "ios-other" ? (
        <InlineAlert
          variant="info"
          action={
            <Button variant="secondary" size="sm" iconStart="copy" onClick={onCopyLink}>
              Copiar link
            </Button>
          }
        >
          Para instalar, abra o BitEnglish no Safari.
        </InlineAlert>
      ) : null}
    </div>
  );
}

/** Passo 6: recorte estático de notificação (decorativo, `aria-hidden` — o texto de apoio já explica). */
function ReminderPreview() {
  return (
    <div
      aria-hidden="true"
      className="flex items-start gap-3 rounded-md border-hairline border-default bg-surface p-3 shadow-pixel-sm"
    >
      <BrandImage
        src="/brand/logo/app-icon.svg"
        darkSrc="/brand/logo/app-icon-dark.svg"
        width={32}
        height={32}
      />
      <div className="min-w-0 type-body-sm text-fg">
        <p className="font-bold">BitEnglish · agora</p>
        <p>Sua sequência de 3 dias está esperando. Bora jogar 5 minutos?</p>
      </div>
    </div>
  );
}
