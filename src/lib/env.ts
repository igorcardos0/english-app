/**
 * Validação das variáveis de ambiente (catálogo completo em docs/infra/env.md).
 *
 * - Variáveis públicas (`NEXT_PUBLIC_*`) são embutidas no bundle do navegador pelo Next.js.
 *   Por isso são lidas com referência estática (`process.env.NEXT_PUBLIC_X`) em `readPublicSource()`.
 * - Variáveis de servidor nunca chegam ao navegador; `getServerEnv()` lança erro se chamado no cliente.
 * - `next.config.ts` chama `assertValidEnv()` para falhar cedo em `next dev`, `next build` e `next start`.
 *
 * Este módulo é carregado pelo `next.config.ts` via TypeScript nativo do Node (type stripping):
 * use só sintaxe apagável (sem `enum`/`namespace`), imports relativos com extensão e nenhum
 * import de `server-only` ou de aliases `@/`.
 */
import { z } from "./zod.ts";

export type EnvSource = Readonly<Record<string, string | undefined>>;

const BASE64URL = /^[A-Za-z0-9_-]+$/;
// Chave pública VAPID: ponto P-256 não comprimido (65 bytes) em base64url sem padding.
const VAPID_PUBLIC_KEY_LENGTH = 87;
// Chave privada VAPID: escalar P-256 (32 bytes) em base64url sem padding.
const VAPID_PRIVATE_KEY_LENGTH = 43;
const CRON_SECRET_MIN_LENGTH = 32;

const optionalText = z.string().trim().min(1).optional();

// `z.httpUrl()` exige domínio com TLD e rejeitaria `localhost`/`127.0.0.1` (Supabase local).
const httpUrl = (message: string) =>
  z.url({ protocol: /^https?$/, hostname: z.regexes.hostname, error: message });

const vapidKey = (length: number) =>
  z
    .string()
    .regex(BASE64URL, {
      error: "deve estar em base64url (A-Z, a-z, 0-9, '-' e '_')",
      abort: true,
    })
    .length(length, { error: `deve ter ${length} caracteres (base64url sem padding)` });

const publicShape = {
  NEXT_PUBLIC_SUPABASE_URL: httpUrl("deve ser uma URL http(s) válida"),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z
    .string()
    .refine((value) => !value.startsWith("sb_secret_"), {
      error: "contém uma chave SECRETA (sb_secret_); use a chave publishable (sb_publishable_)",
      abort: true,
    })
    .refine((value) => value.startsWith("sb_publishable_"), {
      error: "deve começar com sb_publishable_",
    }),
  NEXT_PUBLIC_SITE_URL: httpUrl("deve ser uma URL http(s) válida").refine(
    (value) => !value.endsWith("/"),
    { error: "não pode terminar com barra (/)" },
  ),
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: vapidKey(VAPID_PUBLIC_KEY_LENGTH).optional(),
};

const serverShape = {
  SUPABASE_SECRET_KEY: z.string().refine((value) => value.startsWith("sb_secret_"), {
    error: "deve começar com sb_secret_",
  }),
  CRON_SECRET: z
    .string()
    .min(CRON_SECRET_MIN_LENGTH, {
      error: `deve ter pelo menos ${CRON_SECRET_MIN_LENGTH} caracteres`,
    })
    .optional(),
  VAPID_PRIVATE_KEY: vapidKey(VAPID_PRIVATE_KEY_LENGTH).optional(),
  VAPID_SUBJECT: z
    .string()
    .refine((value) => /^mailto:[^\s@]+@[^\s@]+$/.test(value) || /^https:\/\/\S+$/.test(value), {
      error: "deve começar com mailto: (e-mail) ou https: (URL)",
    })
    .optional(),
  AI_TUTOR_ENABLED: z
    .enum(["true", "false"], { error: 'deve ser "true" ou "false"' })
    .default("false")
    .transform((value) => value === "true"),
  ANTHROPIC_API_KEY: optionalText,
  // Fase do rollout da CSP (threat-model §8.9, SR-FE-64): "enforce" bloqueia; "report-only" só reporta.
  // Ausente = "enforce"; valor desconhecido falha no boot (falha fechada).
  CSP_MODE: z
    .enum(["enforce", "report-only"], { error: 'deve ser "enforce" ou "report-only"' })
    .default("enforce"),
  // Definida pela Vercel ("development" | "preview" | "production"); ausente no ambiente local e no CI.
  VERCEL_ENV: z
    .enum(["development", "preview", "production"], {
      error: 'deve ser "development", "preview" ou "production"',
    })
    .optional(),
};

const PRODUCTION_ONLY_REQUIRED = [
  "CRON_SECRET",
  "VAPID_PRIVATE_KEY",
  "VAPID_SUBJECT",
  "NEXT_PUBLIC_VAPID_PUBLIC_KEY",
] as const;

const publicSchema = z.object(publicShape);

const serverSchema = z.object({ ...publicShape, ...serverShape });

/**
 * Regras condicionais avaliadas sobre a entrada normalizada (e não dentro do schema), para que
 * apareçam junto com os demais problemas mesmo quando outras variáveis também estão inválidas.
 */
function findConditionalProblems(input: EnvSource): string[] {
  const problems: string[] = [];
  if (input.AI_TUTOR_ENABLED === "true" && input.ANTHROPIC_API_KEY === undefined) {
    problems.push("ANTHROPIC_API_KEY: obrigatória quando AI_TUTOR_ENABLED=true");
  }
  if (input.VERCEL_ENV === "production") {
    for (const name of PRODUCTION_ONLY_REQUIRED) {
      if (input[name] === undefined) {
        problems.push(`${name}: obrigatória quando VERCEL_ENV=production`);
      }
    }
  }
  return problems;
}

export type PublicEnv = z.output<typeof publicSchema>;
export type ServerEnv = z.output<typeof serverSchema>;

export class EnvValidationError extends Error {
  readonly problems: readonly string[];

  constructor(problems: readonly string[]) {
    super(
      [
        "Variáveis de ambiente inválidas:",
        ...problems.map((problem) => `  - ${problem}`),
        "Consulte docs/infra/env.md e .env.example.",
      ].join("\n"),
    );
    this.name = "EnvValidationError";
    this.problems = problems;
  }
}

/** Trata string vazia como ausente (ex.: `.env.example` copiado sem preencher). */
function normalize(source: EnvSource): Record<string, string | undefined> {
  const result: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(source)) {
    result[key] = value === undefined || value.trim() === "" ? undefined : value;
  }
  return result;
}

/** Monta a lista de problemas sem nunca incluir os valores das variáveis. */
function describeIssues(issues: readonly z.core.$ZodIssue[], input: EnvSource): string[] {
  const problems = issues.map((issue) => {
    const name = issue.path.map(String).join(".") || "(raiz)";
    const missing = issue.code === "invalid_type" && input[name] === undefined;
    return `${name}: ${missing ? "obrigatória, mas não definida" : issue.message}`;
  });
  return [...new Set(problems)];
}

/**
 * Segredos que nunca podem aparecer em variáveis expostas ao navegador. As públicas conhecidas já
 * têm validação de formato própria; aqui o alvo são variáveis `NEXT_PUBLIC_*` novas ou digitadas errado.
 */
function findLeakedSecrets(source: EnvSource): string[] {
  const secretPrefixes = ["sb_secret_", "sk-ant-"];
  return Object.entries(source)
    .filter(
      ([key, value]) =>
        key.startsWith("NEXT_PUBLIC_") &&
        !Object.hasOwn(publicShape, key) &&
        value !== undefined &&
        secretPrefixes.some((prefix) => value.startsWith(prefix)),
    )
    .map(([key]) => `${key}: contém um segredo; nunca prefixe segredos com NEXT_PUBLIC_`);
}

export function parsePublicEnv(source: EnvSource): PublicEnv {
  const input = normalize(source);
  const result = publicSchema.safeParse(input);
  if (!result.success) {
    throw new EnvValidationError(describeIssues(result.error.issues, input));
  }
  return result.data;
}

export function parseServerEnv(source: EnvSource): ServerEnv {
  const input = normalize(source);
  const result = serverSchema.safeParse(input);
  const problems = [
    ...(result.success ? [] : describeIssues(result.error.issues, input)),
    ...findConditionalProblems(input),
    ...findLeakedSecrets(input),
  ];
  if (problems.length > 0 || !result.success) {
    throw new EnvValidationError([...new Set(problems)]);
  }
  return result.data;
}

/** Valida todo o ambiente (público + servidor). Usado pelo `next.config.ts` para falhar cedo. */
export function assertValidEnv(source: EnvSource = process.env): void {
  parseServerEnv(source);
}

/**
 * Referências estáticas: o Next.js só substitui `process.env.NEXT_PUBLIC_*` no bundle do navegador
 * quando o acesso é literal (sem desestruturação nem chave dinâmica).
 */
function readPublicSource(): EnvSource {
  return {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
    NEXT_PUBLIC_VAPID_PUBLIC_KEY: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
  };
}

let publicEnvCache: PublicEnv | undefined;
let serverEnvCache: ServerEnv | undefined;

/** Variáveis públicas, seguras no navegador e no servidor. */
export function getPublicEnv(): PublicEnv {
  publicEnvCache ??= parsePublicEnv(readPublicSource());
  return publicEnvCache;
}

/** Variáveis de servidor (inclui as públicas). Lança erro se chamado no navegador. */
export function getServerEnv(): ServerEnv {
  if (typeof window !== "undefined") {
    throw new Error("getServerEnv() só pode ser chamado no servidor.");
  }
  serverEnvCache ??= parseServerEnv(process.env);
  return serverEnvCache;
}
