/**
 * Microcopy de "Entrar numa turma" (ranking-turmas.md › Microcopy) — mais específica que `joinClassResultMessage`
 * (erros.md §3.2) e por isso preferida na tela própria (contrato §4). Módulo puro, sem Zod.
 */
export const JOIN_CLASS_MESSAGES = Object.freeze({
  invalid: "Não encontramos uma turma com esse código. Confira as letras e os números.",
  rateLimited: "Muitas tentativas. Tente de novo daqui a uma hora.",
  full: "Essa turma está cheia. Fale com quem passou o código.",
  network: "Sem conexão com a internet. Verifique sua rede e tente de novo.",
  sameClass: "Você já está nesta turma.",
});

/** `class_already_member` (UX): "Você já está na {turma}. Cada aluno fica em uma turma; só o admin pode mudar você de turma." */
export function alreadyMemberMessage(className: string | null): string {
  return `Você já está na ${className ?? "sua turma"}. Cada aluno fica em uma turma; só o admin pode mudar você de turma.`;
}
