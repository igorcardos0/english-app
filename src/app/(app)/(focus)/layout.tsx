import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/empty-state";
import { signOutAction } from "@/lib/auth/actions";
import { getMyProfile } from "@/lib/auth/dal";

/**
 * Modo foco (navegacao.md §6): jogos e resultado da etapa sem AppHeader nem BottomNav, com as safe areas
 * do aparelho. Mesmo gate de onboarding do `(main)/layout.tsx`.
 */
export default async function FocusLayout({ children }: Readonly<{ children: ReactNode }>) {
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
    <main
      id="conteudo"
      tabIndex={-1}
      className="mx-auto flex min-h-dvh w-full max-w-app flex-1 flex-col px-gutter pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
    >
      {children}
    </main>
  );
}
