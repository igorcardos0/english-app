"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";

/** Período "Personalizado" da auditoria: De/Até em campos de data nativos, aplicados na URL. */
export function AuditDateRange() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [from, setFrom] = useState(params.get("de") ?? "");
  const [to, setTo] = useState(params.get("ate") ?? "");
  return (
    <form
      className="flex flex-col gap-3 sm:flex-row sm:items-end"
      onSubmit={(event) => {
        event.preventDefault();
        const next = new URLSearchParams(params.toString());
        next.delete("depois");
        if (from) next.set("de", from);
        else next.delete("de");
        if (to) next.set("ate", to);
        else next.delete("ate");
        router.replace(`${pathname}?${next.toString()}`, { scroll: false });
      }}
    >
      <TextField type="date" label="De" value={from} onChange={(e) => setFrom(e.target.value)} />
      <TextField type="date" label="Até" value={to} onChange={(e) => setTo(e.target.value)} />
      <Button type="submit" variant="secondary" size="sm">
        Aplicar período
      </Button>
    </form>
  );
}
