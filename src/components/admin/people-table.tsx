"use client";

import Link from "next/link";
import { useState } from "react";

import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { formatLastAccess, formatNumber } from "@/lib/admin/format";
import type { PeopleOrder } from "@/lib/admin/people-query";
import { cn } from "@/lib/utils/cn";

import { BulkMoveBar } from "./bulk-move-bar";
import { PersonStatusBadge } from "./person-status-badge";

export type PeopleTableRow = {
  id: string;
  displayName: string;
  avatarKey: string;
  role: "student" | "admin";
  className: string | null;
  weekXp: number;
  lastSignInAt: string | null;
  banned: boolean;
  suspendedUntil: string | null;
};

function SelectBox({
  checked,
  onChange,
  label,
  indeterminate = false,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  indeterminate?: boolean;
}) {
  return (
    <label className="relative inline-flex size-touch-target shrink-0 cursor-pointer items-center justify-center">
      <span className="sr-only">{label}</span>
      <input
        type="checkbox"
        checked={checked}
        ref={(node) => {
          if (node) node.indeterminate = indeterminate;
        }}
        onChange={(event) => onChange(event.target.checked)}
        className="size-icon-sm cursor-pointer rounded-sm accent-(--bt-color-bg-brand)"
      />
    </label>
  );
}

/**
 * AdminTable de Pessoas (pessoas.md): tabela ≥ md, cards no mobile; seleção por página (não atravessa páginas)
 * + barra de lote. E-mail só no detalhe (dado pessoal mínimo na lista). Nomes são texto puro.
 */
export function PeopleTable({
  rows,
  classes,
  order = "last_access",
}: {
  rows: readonly PeopleTableRow[];
  classes: readonly { id: string; name: string }[];
  /** Ordem atual da lista (reflete no `aria-sort` dos cabeçalhos; "cadastro" não tem coluna). */
  order?: PeopleOrder;
}) {
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const allChecked = rows.length > 0 && rows.every((row) => selected.has(row.id));
  const someChecked = !allChecked && rows.some((row) => selected.has(row.id));

  function toggle(id: string, checked: boolean) {
    setSelected((current) => {
      const next = new Set(current);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function toggleAll(checked: boolean) {
    setSelected(checked ? new Set(rows.map((row) => row.id)) : new Set());
  }

  return (
    <>
      <div className="hidden overflow-x-auto rounded-(--bt-card-radius) border-hairline border-(--bt-card-border) bg-(--bt-card-bg) md:block">
        <table className="w-full min-w-[40rem] border-collapse text-left">
          <thead className="sticky top-0 bg-surface-sunken">
            <tr>
              <th scope="col" className="w-12 px-2">
                <SelectBox
                  checked={allChecked}
                  indeterminate={someChecked}
                  onChange={toggleAll}
                  label="Selecionar todas as pessoas desta página"
                />
              </th>
              <th
                scope="col"
                aria-sort={order === "name" ? "ascending" : undefined}
                className="px-3 py-2 type-label text-fg"
              >
                Nome
              </th>
              <th scope="col" className="px-3 py-2 type-label text-fg">
                Turma
              </th>
              <th scope="col" className="px-3 py-2 text-right type-label text-fg">
                XP na semana
              </th>
              <th
                scope="col"
                aria-sort={order === "last_access" ? "descending" : undefined}
                className="px-3 py-2 type-label text-fg"
              >
                Último acesso
              </th>
              <th scope="col" className="px-3 py-2 type-label text-fg">
                Status
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-default">
            {rows.map((row) => (
              <tr
                key={row.id}
                className={cn("hover:bg-surface-raised", selected.has(row.id) && "bg-brand-subtle")}
              >
                <td className="px-2">
                  <SelectBox
                    checked={selected.has(row.id)}
                    onChange={(checked) => toggle(row.id, checked)}
                    label={`Selecionar ${row.displayName}`}
                  />
                </td>
                <td className="px-3 py-2">
                  <Link
                    href={`/admin/pessoas/${row.id}`}
                    className="flex min-h-touch-target items-center gap-3 type-body font-bold text-fg no-underline hover:underline"
                  >
                    <Avatar avatarKey={row.avatarKey} size="sm" />
                    <span className="min-w-0 truncate">{row.displayName}</span>
                    {row.role === "admin" ? (
                      <Badge variant="admin" glyph="shield">
                        Admin
                      </Badge>
                    ) : null}
                  </Link>
                </td>
                <td className="px-3 py-2 type-body-sm text-fg">{row.className ?? "Sem turma"}</td>
                <td className="px-3 py-2 text-right type-body-sm text-fg">
                  {formatNumber(row.weekXp)}
                </td>
                <td className="px-3 py-2 type-body-sm text-fg">
                  {formatLastAccess(row.lastSignInAt)}
                </td>
                <td className="px-3 py-2">
                  <PersonStatusBadge banned={row.banned} suspendedUntil={row.suspendedUntil} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="flex flex-col gap-2 md:hidden">
        {rows.map((row) => (
          <li
            key={row.id}
            className={cn(
              "flex items-start gap-1 rounded-(--bt-card-radius) border-hairline border-(--bt-card-border) bg-(--bt-card-bg) py-2 pr-3",
              selected.has(row.id) && "border-line-brand bg-brand-subtle",
            )}
          >
            <SelectBox
              checked={selected.has(row.id)}
              onChange={(checked) => toggle(row.id, checked)}
              label={`Selecionar ${row.displayName}`}
            />
            <Link
              href={`/admin/pessoas/${row.id}`}
              className="flex min-w-0 flex-1 flex-col gap-1 py-1 no-underline"
            >
              <span className="flex items-center gap-2">
                <Avatar avatarKey={row.avatarKey} size="sm" />
                <span className="min-w-0 flex-1 truncate type-body font-bold text-fg">
                  {row.displayName}
                </span>
              </span>
              <span className="type-body-sm text-fg-muted">
                {row.className ?? "Sem turma"} · {formatNumber(row.weekXp)} XP ·{" "}
                {formatLastAccess(row.lastSignInAt)}
              </span>
              <span className="flex flex-wrap gap-1">
                <PersonStatusBadge banned={row.banned} suspendedUntil={row.suspendedUntil} />
                {row.role === "admin" ? (
                  <Badge variant="admin" glyph="shield">
                    Admin
                  </Badge>
                ) : null}
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <BulkMoveBar
        selectedIds={[...selected]}
        classes={classes}
        onClear={() => setSelected(new Set())}
      />
    </>
  );
}
