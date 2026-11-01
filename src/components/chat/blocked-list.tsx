"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ListGroup } from "@/components/ui/list-item";

import { BlockDialog, type BlockRequest } from "./block-dialog";

export type BlockedPerson = { id: string; name: string; avatarKey: string };

/** "Pessoas bloqueadas" (chat.md › Bloquear e desbloquear): Avatar + nome + "Desbloquear" (ConfirmDialog). */
export function BlockedList({ people }: { people: readonly BlockedPerson[] }) {
  const router = useRouter();
  const [request, setRequest] = useState<BlockRequest | null>(null);
  return (
    <>
      <ListGroup>
        {people.map((person) => (
          <li
            key={person.id}
            className="flex min-h-touch-target-comfortable items-center gap-3 px-4 py-3"
          >
            <Avatar avatarKey={person.avatarKey} size="sm" />
            <span className="min-w-0 flex-1 truncate type-body font-bold text-fg">
              {person.name}
            </span>
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                setRequest({ mode: "unblock", personId: person.id, personName: person.name })
              }
            >
              Desbloquear
            </Button>
          </li>
        ))}
      </ListGroup>
      <BlockDialog
        request={request}
        onClose={() => setRequest(null)}
        onDone={() => router.refresh()}
      />
    </>
  );
}
