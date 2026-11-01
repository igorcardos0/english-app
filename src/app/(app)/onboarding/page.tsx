import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { OnboardingFlow } from "@/components/onboarding/onboarding-flow";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/empty-state";
import { signOutAction } from "@/lib/auth/actions";
import { getMyProfile } from "@/lib/auth/dal";
import { AVATARS, DEFAULT_AVATAR_KEY } from "@/lib/avatars";
import { parseClassCode } from "@/lib/classes/schema";

export const metadata: Metadata = { title: "Primeiro acesso" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Nome automático do cadastro sem nome ("Aluno 0427", `handle_new_user`): o passo 1 começa vazio. */
const AUTO_NAME = /^Aluno \d{4}$/;

/** Avatar padrão do banco → sorteado (onboarding.md: "avatar sorteado"); escolha já salva é mantida. */
function initialAvatar(current: string): string {
  if (current !== DEFAULT_AVATAR_KEY) return current;
  const pick = AVATARS[Math.floor(Math.random() * AVATARS.length)];
  return pick?.key ?? DEFAULT_AVATAR_KEY;
}

/**
 * Onboarding (RF-03). Sob `(app)/layout.tsx` (sessão exigida), fora de `(main)`: modo foco, sem BottomNav.
 * Quem já concluiu vai para o Início. `?codigo=` (validado) e `?foco=codigo` chegam do cadastro.
 */
export default async function OnboardingPage({ searchParams }: { searchParams: SearchParams }) {
  const profile = await getMyProfile();

  if (!profile) {
    return (
      <main
        id="conteudo"
        tabIndex={-1}
        className="mx-auto flex w-full max-w-app flex-1 flex-col justify-center px-gutter py-section"
      >
        <ErrorState
          headingLevel={1}
          title="Não deu para carregar seu perfil"
          description="Verifique sua conexão e tente de novo. Se continuar, saia e entre de novo na sua conta."
          action={
            <form action={signOutAction}>
              <Button type="submit" variant="secondary">
                Sair
              </Button>
            </form>
          }
        />
      </main>
    );
  }

  if (profile.onboardedAt) redirect("/inicio");

  const params = await searchParams;
  const classCode = parseClassCode(params.codigo);

  return (
    <main
      id="conteudo"
      tabIndex={-1}
      className="flex w-full flex-1 flex-col px-gutter pt-[calc(env(safe-area-inset-top)+var(--bt-space-2))] md:py-section"
    >
      <OnboardingFlow
        initialName={AUTO_NAME.test(profile.displayName) ? "" : profile.displayName}
        initialAvatar={initialAvatar(profile.avatarKey)}
        initialGoal={profile.dailyGoalMinutes}
        classCode={classCode}
        focusCode={!classCode && params.foco === "codigo"}
      />
    </main>
  );
}
