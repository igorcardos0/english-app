import type { Metadata } from "next";

import { BlockedList, type BlockedPerson } from "@/components/chat/blocked-list";
import { RetryButton } from "@/components/study/retry-button";
import { Card } from "@/components/ui/card";
import { EmptyState, ErrorState } from "@/components/ui/empty-state";
import { getMyBlocks, getPublicProfiles } from "@/lib/chat/queries";

export const metadata: Metadata = { title: "Pessoas bloqueadas" };

/**
 * Perfil › Configurações › Pessoas bloqueadas (chat.md › Bloquear e desbloquear). Sub-rota: o `h1` está no
 * AppHeader. Nome e avatar via `get_public_profiles` (o aluno não lê `profiles` alheios).
 */
export default async function BlockedPeoplePage() {
  const blocks = await getMyBlocks();
  const profiles = blocks ? await getPublicProfiles(blocks.map((b) => b.personId)) : null;

  if (!blocks || !profiles) {
    return (
      <ErrorState
        description="Não deu para carregar as pessoas bloqueadas. Verifique sua conexão e tente de novo."
        action={<RetryButton />}
      />
    );
  }

  const people: BlockedPerson[] = blocks.flatMap((block) => {
    const profile = profiles.get(block.personId);
    return profile
      ? [{ id: profile.id, name: profile.displayName, avatarKey: profile.avatarKey }]
      : [];
  });

  if (people.length === 0) {
    return (
      <Card aria-labelledby="bloqueados-vazio">
        <EmptyState
          mascot="happy"
          titleId="bloqueados-vazio"
          title="Nenhuma pessoa bloqueada."
          description="Quem você bloquear no chat ou num perfil aparece aqui."
        />
      </Card>
    );
  }

  return (
    <section aria-label="Lista de pessoas bloqueadas" className="flex flex-col gap-3">
      <p className="type-body-sm text-fg-muted">
        Essas pessoas não podem enviar mensagens privadas para você, e as mensagens delas nas salas
        ficam escondidas.
      </p>
      <BlockedList people={people} />
    </section>
  );
}
