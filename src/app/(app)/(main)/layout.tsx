import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { AppHeader } from "@/components/layout/app-header";
import { BottomNav, SideRail } from "@/components/layout/main-nav";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/empty-state";
import { SkipLink } from "@/components/ui/skip-link";
import { signOutAction } from "@/lib/auth/actions";
import { getMyProfile } from "@/lib/auth/dal";

/**
 * Casca das abas (README §4): SkipLink → [trilho ≥ lg] → AppHeader → main#conteudo → BottomNav (< lg).
 * Gate de onboarding: perfil sem `onboarded_at` vai para /onboarding (navegacao.md §7).
 */
export default async function MainLayout({ children }: Readonly<{ children: ReactNode }>) {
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

  if (!profile.onboardedAt) redirect("/onboarding");

  return (
    <div className="flex min-h-dvh flex-1 flex-col lg:pl-side-rail">
      <SkipLink />
      <SideRail />
      <AppHeader />
      <main
        id="conteudo"
        tabIndex={-1}
        className="mx-auto flex w-full max-w-app flex-1 flex-col gap-(--bt-space-stack-md) px-gutter pt-4 pb-[calc(var(--bt-size-bottom-nav)+env(safe-area-inset-bottom)+var(--bt-space-6))] lg:pb-section"
      >
        {children}
      </main>
      <BottomNav />
    </div>
  );
}
