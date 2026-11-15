"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { Avatar } from "@/components/ui/avatar";
import { Emblem } from "@/components/ui/emblem";
import { Menu } from "@/components/ui/menu";
import { TabPanel, Tabs } from "@/components/ui/tabs";
import { INPUT_CLASSES } from "@/components/ui/text-field";
import { formatNumber } from "@/lib/admin/format";
import { moveUsersAction } from "@/lib/admin/people-actions";
import {
  EMBLEM_COLOR_LABELS,
  EMBLEM_SYMBOL_LABELS,
  isEmblemColor,
  isEmblemSymbol,
} from "@/lib/emblems";
import { cn } from "@/lib/utils/cn";

import { BulkMoveBar } from "./bulk-move-bar";
import { EditClassButton } from "./class-dialog";
import { CopyCodeButton } from "./invite-code";
import { ReasonConfirmDialog } from "./reason-confirm-dialog";
import { SelectField } from "./select-field";
import { useAdminAction } from "./use-admin-action";

type Member = {
  id: string;
  displayName: string;
  avatarKey: string;
  weekXp: number;
  stage: { level: number; stage: number } | null;
};

type Props = {
  klass: { id: string; name: string; symbol: string; color: string; inviteCode: string };
  members: readonly Member[];
  classes: readonly { id: string; name: string }[];
  weekRank: number | null;
  seasonRank: number | null;
};

type TabValue = "alunos" | "progresso" | "configuracoes";

const TABS = [
  { value: "alunos", label: "Alunos" },
  { value: "progresso", label: "Progresso" },
  { value: "configuracoes", label: "Configurações" },
] as const;

/** Tabs do detalhe da turma (turmas.md): Alunos (seleção, mover em lote, remover) / Progresso / Configurações. */
export function ClassDetailTabs({ klass, members, classes, weekRank, seasonRank }: Props) {
  const router = useRouter();
  const { run, pending, toast } = useAdminAction();
  const [tab, setTab] = useState<TabValue>("alunos");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [single, setSingle] = useState<null | { member: Member; mode: "move" | "remove" }>(null);
  const [target, setTarget] = useState("");

  const visible = useMemo(() => {
    const term = query.trim().toLocaleLowerCase("pt-BR");
    return term
      ? members.filter((m) => m.displayName.toLocaleLowerCase("pt-BR").includes(term))
      : members;
  }, [members, query]);

  function toggle(id: string, checked: boolean) {
    setSelected((current) => {
      const next = new Set(current);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  async function moveOne(member: Member, classId: string | null, reason: string) {
    const result = await run(() => moveUsersAction({ userIds: [member.id], classId, reason }));
    if (!result.ok) return false;
    setSingle(null);
    setTarget("");
    toast.show(
      classId
        ? `${member.displayName} agora está na ${classes.find((c) => c.id === classId)?.name ?? "turma"}.`
        : `${member.displayName} saiu da ${klass.name}.`,
    );
    return true;
  }

  const symbolLabel = isEmblemSymbol(klass.symbol) ? EMBLEM_SYMBOL_LABELS[klass.symbol] : "—";
  const colorLabel = isEmblemColor(klass.color) ? EMBLEM_COLOR_LABELS[klass.color] : "—";

  return (
    <div className="flex flex-col gap-4">
      <Tabs
        label="Seções da turma"
        idPrefix="turma"
        items={TABS}
        value={tab}
        onValueChange={setTab}
      />

      <TabPanel idPrefix="turma" value="alunos" active={tab === "alunos"}>
        <div className="flex flex-col gap-3">
          {members.length === 0 ? (
            <div className="flex flex-col items-start gap-2 rounded-md bg-surface-sunken p-4">
              <p className="type-body text-fg">
                Ninguém entrou nesta turma ainda. Compartilhe o código {klass.inviteCode}.
              </p>
              <CopyCodeButton code={klass.inviteCode} />
            </div>
          ) : (
            <>
              <label htmlFor="buscar-aluno" className="sr-only">
                Buscar aluno
              </label>
              <input
                id="buscar-aluno"
                type="search"
                placeholder="Buscar aluno"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className={INPUT_CLASSES}
              />
              <ul className="flex flex-col divide-y divide-default rounded-md border-hairline border-default">
                {visible.map((member) => (
                  <li
                    key={member.id}
                    className={cn(
                      "flex items-center gap-2 py-1 pr-1",
                      selected.has(member.id) && "bg-brand-subtle",
                    )}
                  >
                    <label className="relative inline-flex size-touch-target shrink-0 cursor-pointer items-center justify-center">
                      <span className="sr-only">Selecionar {member.displayName}</span>
                      <input
                        type="checkbox"
                        checked={selected.has(member.id)}
                        onChange={(event) => toggle(member.id, event.target.checked)}
                        className="size-icon-sm cursor-pointer accent-(--bt-color-bg-brand)"
                      />
                    </label>
                    <Avatar avatarKey={member.avatarKey} size="sm" />
                    <span className="min-w-0 flex-1 truncate type-body font-bold text-fg">
                      {member.displayName}
                    </span>
                    <span className="shrink-0 type-body-sm text-fg-muted">
                      {formatNumber(member.weekXp)} XP
                    </span>
                    <Menu
                      label={`Mais ações para ${member.displayName}`}
                      items={[
                        {
                          id: "ver",
                          label: "Ver pessoa",
                          glyph: "user",
                          onSelect: () => router.push(`/admin/pessoas/${member.id}`),
                        },
                        {
                          id: "mover",
                          label: "Mover para outra turma",
                          glyph: "users",
                          onSelect: () => setSingle({ member, mode: "move" }),
                        },
                        {
                          id: "remover",
                          label: "Remover da turma",
                          glyph: "trash",
                          destructive: true,
                          onSelect: () => setSingle({ member, mode: "remove" }),
                        },
                      ]}
                    />
                  </li>
                ))}
              </ul>
              {visible.length === 0 ? (
                <p className="type-body-sm text-fg-muted">Ninguém com esse nome.</p>
              ) : null}
              <BulkMoveBar
                selectedIds={[...selected]}
                classes={classes}
                onClear={() => setSelected(new Set())}
                noun="alunos"
                excludeClassId={klass.id}
              />
            </>
          )}
        </div>
      </TabPanel>

      <TabPanel idPrefix="turma" value="progresso" active={tab === "progresso"}>
        <div className="flex flex-col gap-3">
          <ul className="flex flex-wrap gap-4 type-body text-fg">
            <li>
              {weekRank ? `${weekRank}º no ranking da semana` : "Sem XP no ranking da semana"}
            </li>
            <li>{seasonRank ? `${seasonRank}º na temporada` : "Sem XP na temporada"}</li>
          </ul>
          {members.length === 0 ? (
            <p className="type-body-sm text-fg-muted">Sem alunos para mostrar.</p>
          ) : (
            <table className="w-full border-collapse text-left">
              <thead>
                <tr>
                  <th scope="col" className="py-2 type-label text-fg">
                    Aluno
                  </th>
                  <th scope="col" className="py-2 type-label text-fg">
                    Etapa atual
                  </th>
                  <th scope="col" className="py-2 text-right type-label text-fg">
                    XP na semana
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-default">
                {members.map((member) => (
                  <tr key={member.id}>
                    <td className="py-2 type-body-sm text-fg">{member.displayName}</td>
                    <td className="py-2 type-body-sm text-fg">
                      {member.stage
                        ? `Nível ${member.stage.level} · Etapa ${member.stage.stage}`
                        : "—"}
                    </td>
                    <td className="py-2 text-right type-body-sm text-fg">
                      {formatNumber(member.weekXp)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </TabPanel>

      <TabPanel idPrefix="turma" value="configuracoes" active={tab === "configuracoes"}>
        <div className="flex flex-col items-start gap-3">
          <div className="flex items-center gap-3">
            <Emblem symbol={klass.symbol} color={klass.color} size="md" />
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 type-body-sm">
              <dt className="text-fg-muted">Nome</dt>
              <dd className="text-fg">{klass.name}</dd>
              <dt className="text-fg-muted">Símbolo</dt>
              <dd className="text-fg">{symbolLabel}</dd>
              <dt className="text-fg-muted">Cor</dt>
              <dd className="text-fg">{colorLabel}</dd>
            </dl>
          </div>
          <EditClassButton
            klass={{ id: klass.id, name: klass.name, symbol: klass.symbol, color: klass.color }}
          />
          <p className="type-caption text-fg-muted">Arquivar turma fica para depois do MVP.</p>
        </div>
      </TabPanel>

      <ReasonConfirmDialog
        open={single?.mode === "move"}
        onCancel={() => setSingle(null)}
        title={single ? `Mover ${single.member.displayName} para outra turma` : "Mover"}
        confirmLabel="Mover"
        confirmVariant="primary"
        reasonOptional
        loading={pending}
        extraValid={target !== ""}
        onConfirm={(reason) => (single ? moveOne(single.member, target, reason) : false)}
      >
        <SelectField
          label="Turma de destino"
          placeholder="Selecionar turma"
          options={classes
            .filter((c) => c.id !== klass.id)
            .map((c) => ({ value: c.id, label: c.name }))}
          value={target}
          onChange={(event) => setTarget(event.target.value)}
        />
      </ReasonConfirmDialog>
      <ReasonConfirmDialog
        open={single?.mode === "remove"}
        onCancel={() => setSingle(null)}
        title={single ? `Remover ${single.member.displayName} da ${klass.name}?` : "Remover"}
        description="A pessoa sai do ranking e do chat da turma. O XP dela continua."
        confirmLabel="Remover"
        reasonOptional
        loading={pending}
        onConfirm={(reason) => (single ? moveOne(single.member, null, reason) : false)}
      />
    </div>
  );
}
