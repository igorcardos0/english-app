/**
 * Regras de permissão das ações sobre uma pessoa (admin/README.md › Permissões; pessoas.md). Módulo puro.
 * O banco reconfere tudo (TARGET_IS_SELF, TARGET_IS_ADMIN, LAST_ADMIN); aqui só desativamos com o motivo em texto.
 */
import { OTHER_ADMIN_REASON, SELF_ACTION_REASON } from "./labels";

export type PersonActionKey =
  | "setRole"
  | "moveClass"
  | "removeFromClass"
  | "suspend"
  | "liftSuspension"
  | "ban"
  | "unban"
  | "deleteAccount";

export type ActionRule = { enabled: boolean; reason: string | null };

export type PersonActionRules = Record<PersonActionKey, ActionRule>;

const OK: ActionRule = { enabled: true, reason: null };

export function personActionRules(input: {
  selfId: string;
  targetId: string;
  targetRole: "student" | "admin";
  hasClass: boolean;
  suspended: boolean;
  banned: boolean;
  removed?: boolean;
}): PersonActionRules {
  const isSelf = input.selfId === input.targetId;
  const self: ActionRule = { enabled: false, reason: SELF_ACTION_REASON };
  const otherAdmin: ActionRule = { enabled: false, reason: OTHER_ADMIN_REASON };
  const removed: ActionRule = { enabled: false, reason: "A conta desta pessoa foi excluída." };

  if (input.removed) {
    return {
      setRole: removed,
      moveClass: removed,
      removeFromClass: removed,
      suspend: removed,
      liftSuspension: removed,
      ban: removed,
      unban: removed,
      deleteAccount: removed,
    };
  }
  if (isSelf) {
    return {
      setRole: self,
      moveClass: self,
      removeFromClass: self,
      suspend: self,
      liftSuspension: self,
      ban: self,
      unban: self,
      deleteAccount: self,
    };
  }
  const isAdmin = input.targetRole === "admin";
  return {
    setRole: OK,
    moveClass: OK,
    removeFromClass: input.hasClass
      ? OK
      : { enabled: false, reason: "A pessoa não está em turma." },
    suspend: isAdmin ? otherAdmin : OK,
    liftSuspension: input.suspended ? OK : { enabled: false, reason: "O chat não está suspenso." },
    ban: isAdmin
      ? otherAdmin
      : input.banned
        ? { enabled: false, reason: "A conta já está banida." }
        : OK,
    unban: input.banned ? OK : { enabled: false, reason: "A conta não está banida." },
    deleteAccount: OK,
  };
}
