/**
 * Rótulos PT do admin (admin/*.md › Microcopy; contrato §5). Módulo puro, sem Zod — usado por páginas e folhas cliente.
 */

// ---------------------------------------------------------------------------------------------
// Auditoria
// ---------------------------------------------------------------------------------------------

/** Tabelas de conteúdo auditadas pelo trigger `content_audit` (ação `<tabela>.<op>`). */
export const CONTENT_TABLES = [
  "levels",
  "stages",
  "words",
  "stage_words",
  "sentences",
  "stage_crossword_entries",
  "game_types",
  "achievements",
  "profanity_terms",
] as const;

const CONTENT_NOUNS: Readonly<Record<string, string>> = Object.freeze({
  levels: "nível",
  stages: "etapa",
  words: "palavra",
  stage_words: "palavra da etapa",
  sentences: "frase",
  stage_crossword_entries: "cruzada da etapa",
  game_types: "jogo",
  achievements: "conquista",
  profanity_terms: "termo bloqueado",
});

/** Ações fixas gravadas pelas RPCs (contrato §5). */
export const AUDIT_ACTION_LABELS: Readonly<Record<string, string>> = Object.freeze({
  "class.create": "Criou turma",
  "class.update": "Editou turma",
  "class.regenerate_code": "Regenerou código",
  "user.move_class": "Moveu de turma",
  "user.set_role": "Mudou papel",
  "user.suspend": "Suspendeu chat",
  "user.lift_suspension": "Tirou suspensão",
  "user.ban": "Baniu",
  "user.unban": "Reativou",
  "user.delete": "Excluiu conta",
  account_deleted: "Conta excluída pela pessoa",
  "message.delete": "Apagou mensagem",
  "message.restore": "Restaurou mensagem",
  "report.resolve": "Resolveu denúncia",
  "content_report.resolve": "Resolveu report",
  "settings.update": "Alterou configurações",
});

/** Todas as ações conhecidas (filtro "Ação" da auditoria), incluindo `<tabela>.<op>` de conteúdo. */
export const AUDIT_ACTION_OPTIONS: readonly { value: string; label: string }[] = Object.freeze([
  ...Object.entries(AUDIT_ACTION_LABELS).map(([value, label]) => ({ value, label })),
  ...CONTENT_TABLES.flatMap((table) => [
    { value: `${table}.insert`, label: `Adicionou ${CONTENT_NOUNS[table]}` },
    { value: `${table}.update`, label: `Editou ${CONTENT_NOUNS[table]}` },
    { value: `${table}.delete`, label: `Removeu ${CONTENT_NOUNS[table]}` },
  ]),
]);

const KNOWN_ACTIONS: ReadonlySet<string> = new Set(AUDIT_ACTION_OPTIONS.map((o) => o.value));

export function isKnownAuditAction(action: string): boolean {
  return KNOWN_ACTIONS.has(action);
}

type Details = Record<string, unknown> | null | undefined;

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function suspensionDays(details: Details, createdAt?: string): number | null {
  const until = typeof details?.until === "string" ? Date.parse(details.until) : Number.NaN;
  const from = createdAt ? Date.parse(createdAt) : Number.NaN;
  if (!Number.isFinite(until) || !Number.isFinite(from)) return null;
  return Math.max(1, Math.round((until - from) / 86_400_000));
}

/**
 * Rótulo da ação para a tela (auditoria.md › "Ações (rótulos)"). Usa `details` só para refinar o verbo
 * (remover × mover, publicar × despublicar, resolver × descartar × reabrir) — nunca mostra texto livre aqui.
 */
export function auditActionLabel(action: string, details?: Details, createdAt?: string): string {
  if (action === "user.move_class") {
    return details && details.to === null ? "Removeu da turma" : "Moveu de turma";
  }
  if (action === "user.suspend") {
    const days = suspensionDays(details, createdAt);
    return days ? `Suspendeu chat (${days} d)` : "Suspendeu chat";
  }
  if (action === "report.resolve" || action === "content_report.resolve") {
    const noun = action === "report.resolve" ? "denúncia" : "report";
    if (details?.to === "dismissed") return `Descartou ${noun}`;
    if (details?.to === "open") return `Reabriu ${noun}`;
    return `Resolveu ${noun}`;
  }
  const fixed = AUDIT_ACTION_LABELS[action];
  if (fixed) return fixed;

  const [table, op] = action.split(".");
  if (table && op && Object.hasOwn(CONTENT_NOUNS, table)) {
    const noun = CONTENT_NOUNS[table] ?? table;
    if (op === "update") {
      const changes = asRecord(details?.changes);
      const keys = changes ? Object.keys(changes) : [];
      if (keys.length === 1 && keys[0] === "published") {
        const pair = changes?.published;
        const to = Array.isArray(pair) ? pair[1] : undefined;
        return to === true ? `Publicou ${noun}` : `Despublicou ${noun}`;
      }
      return `Editou ${noun}`;
    }
    if (op === "insert") return `Adicionou ${noun}`;
    if (op === "delete") return `Removeu ${noun}`;
  }
  return action;
}

/** Filtro "Alvo" da auditoria → valores de `audit_log.target_type`. */
export const AUDIT_TARGET_GROUPS = Object.freeze({
  user: { label: "Pessoa", types: ["user"] },
  class: { label: "Turma", types: ["class"] },
  content: { label: "Conteúdo", types: [...CONTENT_TABLES] },
  message: { label: "Mensagem", types: ["message"] },
  report: { label: "Denúncia", types: ["report", "content_report"] },
  settings: { label: "Configurações", types: ["settings"] },
} as const);

export type AuditTargetGroup = keyof typeof AUDIT_TARGET_GROUPS;

export function isAuditTargetGroup(value: unknown): value is AuditTargetGroup {
  return typeof value === "string" && Object.hasOwn(AUDIT_TARGET_GROUPS, value);
}

export function auditTargetTypeLabel(targetType: string): string {
  for (const group of Object.values(AUDIT_TARGET_GROUPS)) {
    if ((group.types as readonly string[]).includes(targetType)) {
      return Object.hasOwn(CONTENT_NOUNS, targetType)
        ? capitalize(CONTENT_NOUNS[targetType] ?? targetType)
        : group.label;
    }
  }
  return targetType;
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Chaves de `details` em PT para o detalhe expansível (texto puro). */
export const AUDIT_DETAIL_KEY_LABELS: Readonly<Record<string, string>> = Object.freeze({
  reason: "Motivo",
  note: "Nota",
  until: "Até",
  from: "Antes",
  to: "Depois",
  name: "Nome",
  emblem_symbol: "Símbolo",
  emblem_color: "Cor",
  room_id: "Sala",
  sender_id: "Autor",
  has_reason: "Com motivo",
  revoked: "Bans revogados",
  changes: "Alterações",
  row: "Registro",
  season_start: "Início da temporada",
  season_end: "Fim da temporada",
  default_daily_goal_minutes: "Meta diária padrão",
  chat_max_per_minute: "Mensagens por minuto",
  chat_max_per_day: "Mensagens por dia",
  ai_tutor_enabled: "Tutor de IA",
  published: "Publicada",
  en: "Inglês",
  pt: "Português",
  crossword_clue: "Pista das cruzadas",
  example_en: "Frase em inglês",
  example_pt: "Frase em português",
  distractors_en: "Distratores (inglês)",
  distractors_pt: "Distratores (português)",
  part_of_speech: "Classe gramatical",
  emoji: "Emoji",
});

// ---------------------------------------------------------------------------------------------
// Pessoas
// ---------------------------------------------------------------------------------------------

export type PersonStatus = "active" | "suspended" | "banned";

export const PERSON_STATUS_LABELS: Readonly<Record<PersonStatus, string>> = Object.freeze({
  active: "Ativa",
  suspended: "Suspensa",
  banned: "Banida",
});

export function personStatus(row: {
  banned: boolean | null;
  suspended_until: string | null;
}): PersonStatus {
  if (row.banned) return "banned";
  if (row.suspended_until && Date.parse(row.suspended_until) > Date.now()) return "suspended";
  return "active";
}

export const ROLE_LABELS: Readonly<Record<"student" | "admin", string>> = Object.freeze({
  student: "Aluno",
  admin: "Admin",
});

/** Prazos de suspensão (pessoas.md / moderacao.md). */
export const SUSPENSION_PRESETS = [
  { value: "1", label: "1 dia", days: 1 },
  { value: "3", label: "3 dias", days: 3 },
  { value: "7", label: "7 dias", days: 7 },
  { value: "30", label: "30 dias", days: 30 },
  { value: "date", label: "Até uma data", days: null },
] as const;

export const REASON_MIN = 5;
export const REASON_MAX = 300;
/** `admin_delete_message` recusa motivo > 200 (INVALID_ARGUMENT). */
export const MESSAGE_REASON_MAX = 200;
export const SUSPENSION_MAX_DAYS = 365;

export const SELF_ACTION_REASON = "Você não pode fazer isso com a sua própria conta.";
export const OTHER_ADMIN_REASON = "Não é possível banir ou suspender um administrador.";

// ---------------------------------------------------------------------------------------------
// Moderação e conteúdo
// ---------------------------------------------------------------------------------------------

/** enum `report_reason` (contrato §5) → texto do Sheet de denúncia (chat.md). */
export const REPORT_REASON_LABELS: Readonly<Record<string, string>> = Object.freeze({
  harassment: "Ofensa ou assédio",
  spam: "Spam ou propaganda",
  scam: "Golpe ou link suspeito",
  hate: "Discurso de ódio",
  sexual: "Conteúdo sexual ou violento",
  other: "Outro",
});

export const PERSONAL_DATA_PREFIX = "[dados pessoais] ";

/** Motivo exibido de uma denúncia: "dados pessoais" chega como `other` + prefixo em `details` (contrato §5). */
export function reportReasonLabel(reason: string, details?: string | null): string {
  if (reason === "other" && details?.startsWith(PERSONAL_DATA_PREFIX)) {
    return "Dados pessoais expostos";
  }
  return REPORT_REASON_LABELS[reason] ?? "Outro";
}

/** Texto enviado pelo denunciante sem o prefixo técnico. */
export function reportDetailsText(details: string | null | undefined): string | null {
  if (!details) return null;
  const text = details.startsWith(PERSONAL_DATA_PREFIX)
    ? details.slice(PERSONAL_DATA_PREFIX.length)
    : details;
  return text.trim() === "" ? null : text;
}

/** enum `content_report_reason` (jogos/README.md › Reportar erro). */
export const CONTENT_REPORT_REASON_LABELS: Readonly<Record<string, string>> = Object.freeze({
  wrong_translation: "Tradução errada",
  typo: "Palavra escrita errado",
  bad_example: "Frase de exemplo estranha",
  bad_image: "Imagem não combina",
  offensive: "Conteúdo ofensivo",
  other: "Outro",
});

export function contentReportReasonLabel(reason: string, details?: string | null): string {
  if (reason === "other" && details?.startsWith("Pista confusa")) return "Pista confusa";
  return CONTENT_REPORT_REASON_LABELS[reason] ?? "Outro";
}

export const REPORT_STATUS_LABELS: Readonly<Record<string, string>> = Object.freeze({
  open: "Aberta",
  resolved: "Resolvida",
  dismissed: "Descartada",
});

/** enum `part_of_speech`. */
export const PART_OF_SPEECH_LABELS: Readonly<Record<string, string>> = Object.freeze({
  noun: "substantivo",
  verb: "verbo",
  adjective: "adjetivo",
  adverb: "advérbio",
  pronoun: "pronome",
  preposition: "preposição",
  conjunction: "conjunção",
  interjection: "interjeição",
  determiner: "determinante",
  numeral: "numeral",
  phrase: "expressão",
});

export const PART_OF_SPEECH_VALUES = Object.keys(PART_OF_SPEECH_LABELS) as readonly string[];

export const ROOM_KIND_LABELS: Readonly<Record<string, string>> = Object.freeze({
  general: "Geral",
  class: "Turma",
  direct: "Mensagem privada",
});
