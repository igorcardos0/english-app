/** DTO mínimo das Server Actions admin (SR-FE-06). Módulo puro: usado também pelas folhas cliente. */
export type AdminActionFailure = {
  ok: false;
  message: string;
  /** Código estável do banco (`LAST_ADMIN`, `CLASS_NAME_TAKEN`…), quando houver. */
  code?: string;
  /** Campo do formulário com erro (caminho do Zod). */
  field?: string;
  /** A sessão perdeu aal2: o cliente leva ao desafio MFA. */
  mfaRequired?: boolean;
};

export type AdminActionResult<T = null> = { ok: true; data: T } | AdminActionFailure;

export const MFA_CHALLENGE_PATH = "/entrar/verificacao?voltar=/admin";
