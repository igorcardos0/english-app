# O3-FE-03 — Contrato comum das 3 frentes (social, admin, push, IA)

De: lead-frontend | Para: frontend-ui (.1), frontend-performance-seo (.2), frontend-cro-analytics (.3) | Onda 3

Este contrato existe para que as 3 frentes rodem **em paralelo sem colidir**. Ele vale junto com o briefing de cada sub.
Em caso de conflito entre este arquivo e o briefing, **este arquivo vence** nos pontos de integração (donos, assinaturas, nomes acessíveis).

## 1. Donos de arquivo (escopo disjunto)

| Frente | Pode criar/alterar |
|---|---|
| **.1 frontend-ui** — chat e relações entre alunos | `src/app/(app)/**/chat/**` (inclusive um route group próprio do chat dentro de `src/app/(app)/`, se precisar de layout de modo foco), `src/app/(app)/(main)/u/**`, `src/app/(app)/(main)/perfil/configuracoes/bloqueados/**`, `src/components/chat/**`, `src/lib/chat/**`, `src/lib/supabase/client.ts`, `src/components/ui/menu.tsx` (+ teste), `src/components/layout/app-header.tsx`, `src/components/layout/main-nav.tsx`, `src/components/layout/app-routes.ts` (+ `app-routes.test.ts`), `src/app/(app)/(main)/layout.tsx` (só se precisar) |
| **.2 frontend-performance-seo** — ranking, turmas, Início, push, tutor, rotas e E2E | `src/app/(app)/(main)/ranking/**`, `src/app/(app)/(main)/turma/**`, `src/app/t/**`, `src/app/(app)/(main)/tutor/**`, `src/app/api/**`, `src/app/(app)/(main)/inicio/**`, `src/app/(app)/(main)/estudar/page.tsx`, `src/app/(app)/(main)/perfil/configuracoes/page.tsx`, `src/app/(app)/onboarding/**`, `src/components/{ranking,classes,push,tutor,home,settings,onboarding,pwa}/**`, `src/components/study/study-cards.tsx`, `src/components/ui/emblem.tsx`, `src/lib/emblems.ts`, `src/lib/{ranking,push,ai}/**`, `src/lib/classes/**`, `src/lib/progress/celebrated.ts`, `src/lib/auth/actions.ts` (só o "Sair" remover a inscrição push, se precisar), `public/sw.js`, `vercel.json` (só o bloco `crons`), `package.json` + `pnpm-lock.yaml` (só acrescentar `web-push`, `@types/web-push`, `@anthropic-ai/sdk`), `.env.local` (só **acrescentar** as variáveis de push de desenvolvimento), `tests/e2e/social.spec.ts`, `docs/frontend/**`. Se precisar: `next.config.ts`, `src/proxy.ts`, `src/lib/security/**` (registre o motivo) |
| **.3 frontend-cro-analytics** — área admin completa | `src/app/admin/**`, `src/components/admin/**`, `src/lib/admin/**`, `src/lib/supabase/admin.ts`, `src/components/ui/tabs.tsx` (+ teste), `src/components/ui/emblem-picker.tsx` (+ teste), `src/components/layout/admin-shell.tsx`, `src/components/layout/admin-sections.ts` |

**Somente leitura para as 3 frentes** (se precisar mudar, escreva no relatório; o lead decide): `src/lib/errors.ts` (já traz **todos** os códigos de `docs/dados/erros.md`), `src/lib/auth/**` (exceto o caso de `actions.ts` da .2), `src/lib/env.ts`, `src/lib/supabase/server.ts`, `src/lib/supabase/types.ts`, os demais `src/components/ui/**`, `src/components/layout/**` não listados acima, `src/games/**`, `src/styles/**`, configs da raiz (`tsconfig`, ESLint, Prettier, `vitest.config.*`, `playwright.config.*`), `tests/e2e/*` existentes.

**Proibido para todos:** `supabase/**`, `content/**`, `design/**`, `public/brand/**`, `.github/**`, `src/styles/tokens.css`. Faltou RPC, coluna ou permissão no banco → **não contorne com a secret key** nem invente: registre a pendência (§8) e entregue a UI com o que existe.

## 2. Módulos compartilhados — "Passo 1" (criar ANTES de qualquer outra coisa)

Cada dono cria estes arquivos **nos primeiros minutos**, com a assinatura exata abaixo (implementação completa pode vir depois; o placeholder já tem que compilar).
As outras frentes importam por esse caminho e **não** criam cópias.

### 2.1 `src/lib/emblems.ts` + `src/components/ui/emblem.tsx` — dono .2; usam .1 e .3

```ts
// src/lib/emblems.ts — módulo puro (sem React, sem Zod). Allow-list SR-FE-16 / D-A13.
export const EMBLEM_SYMBOLS = ["crown", "flame", "lightning", "mountain", "planet", "rocket", "stars", "wave"] as const;
export const EMBLEM_COLORS = ["full", "gray", "navy"] as const;
export type EmblemSymbol = (typeof EMBLEM_SYMBOLS)[number];
export type EmblemColor = (typeof EMBLEM_COLORS)[number];
export const EMBLEM_SYMBOL_LABELS: Readonly<Record<EmblemSymbol, string>>; // Coroa, Chama, Raio, Montanha, Planeta, Foguete, Estrelas, Onda
export const EMBLEM_COLOR_LABELS: Readonly<Record<EmblemColor, string>>;   // Colorido, Cinza, Marinho
export const DEFAULT_EMBLEM: { readonly symbol: EmblemSymbol; readonly color: EmblemColor }; // stars + full
export function isEmblemSymbol(value: unknown): value is EmblemSymbol;
export function isEmblemColor(value: unknown): value is EmblemColor;
/** "/brand/emblems/<símbolo>-<cor>.svg"; valor fora da allow-list → DEFAULT_EMBLEM. Nunca interpola texto do banco sem passar pela lista. */
export function emblemSrc(symbol: unknown, color: unknown): string;
```

```tsx
// src/components/ui/emblem.tsx — Server Component compatível (sem "use client"), mesmo padrão do Avatar (grade 32 × k, sem borrar).
export type EmblemSize = "sm" | "md" | "lg"; // 32 / 64 / 96 px (size.avatar-*); pódio do 1º = "md" (size.art-sm = 64)
export function Emblem(props: {
  symbol: unknown;
  color: unknown;
  size?: EmblemSize;      // padrão "md"
  name?: string;          // nome da turma: alt="Emblema da {name}"; omitido = decorativo (alt="")
  className?: string;
}): JSX.Element;
```

### 2.2 `src/lib/supabase/admin.ts` — dono .3; usa .2 (rota de cron)

Texto exato (SR-FE-02: único módulo que usa a secret key; só para ban/desban no Auth e para a rota de cron):

```ts
import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { getServerEnv } from "@/lib/env";

import type { Database } from "./types";

/**
 * Cliente com a secret key (ignora RLS) — SR-FE-02. Usos permitidos: Auth Admin API (ban/desban, SR-FE-17) e a rota
 * `/api/cron/streak-reminder` (SR-FE-19/20). Nunca para ler ou gravar dados em nome do usuário logado (use `@/lib/supabase/server`).
 * Crie um por requisição; sem sessão persistida.
 */
export function createAdminClient(): SupabaseClient<Database> {
  const env = getServerEnv();
  return createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
```

### 2.3 `src/lib/ai/availability.ts` — dono .2; usa .3 (Configurações e "Gerar com IA")

```ts
import "server-only";
export type AiServerStatus = {
  /** AI_TUTOR_ENABLED=true no ambiente do servidor. */
  envEnabled: boolean;
  /** ANTHROPIC_API_KEY definida (o valor nunca sai deste módulo). */
  keyConfigured: boolean;
};
export function getAiServerStatus(): AiServerStatus;
```
O tutor só responde quando `envEnabled && keyConfigured && settings.ai_tutor_enabled`. O "Gerar com IA" do admin fica **"Em breve" nesta onda** em qualquer caso (geração é backlog do PLANO §4); o Switch do tutor em Admin › Configurações só habilita com `envEnabled && keyConfigured`.

### 2.4 `src/components/ui/menu.tsx` — dono .1; usa .3

```tsx
"use client";
export type MenuItem = {
  id: string;
  label: string;            // texto visível = nome acessível (sem aria-label divergente — ver §9)
  onSelect: () => void;
  glyph?: GlyphName;        // de "@/components/ui/icon"
  destructive?: boolean;    // texto color.fg.danger
  disabled?: boolean;
};
export function Menu(props: {
  label: string;            // nome acessível do botão gatilho (IconButton more-vertical), ex.: "Mais ações para Ana"
  items: readonly MenuItem[];
  triggerGlyph?: GlyphName; // padrão "more-vertical"
  align?: "start" | "end";  // padrão "end"
  className?: string;
}): JSX.Element;
```
Padrão WAI-ARIA menu button: `aria-haspopup="menu"`, `aria-expanded`, `role="menu"`/`menuitem`, setas/Home/End, Esc fecha e devolve o foco. No mobile pode abrir como sheet (componentes.md › Menu).

### 2.5 `src/components/ui/tabs.tsx` — dono .3; .2 pode usar (opcional)

```tsx
"use client";
export type TabItem<T extends string> = { value: T; label: string };
export function Tabs<T extends string>(props: {
  label: string;                 // aria-label do tablist
  idPrefix: string;              // ids estáveis: `${idPrefix}-tab-${value}` e `${idPrefix}-panel-${value}`
  items: readonly TabItem<T>[];
  value: T;
  onValueChange: (value: T) => void;
  className?: string;
}): JSX.Element;                 // role=tablist + tabs com roving tabindex (setas, Home, End; ativação automática)
export function TabPanel(props: { idPrefix: string; value: string; active: boolean; children: ReactNode }): JSX.Element;
```

### 2.6 `src/components/chat/home-chat-card.tsx` — dono .1; usa .2 (Início)

```tsx
/** Card "Chat" do Início (inicio.md, RF-04): última atividade + "Abrir chat". Server Component sem props; busca os próprios dados. */
export async function HomeChatCard(): Promise<JSX.Element>;
```
Placeholder do Passo 1: Card com título "Chat" e `ButtonLink href="/chat"` "Abrir chat". A .2 só posiciona `<HomeChatCard />` na página `/inicio` (dentro de `Suspense` se fizer sentido) — sem duplicar a lógica do chat.

### 2.7 `src/lib/progress/celebrated.ts` — dono .2; usa .1

```ts
// Módulo puro de navegador. Conquistas já celebradas por este aparelho (chave localStorage "bt-achievements-celebrated",
// JSON array de códigos). Independente de "bt-achievements-seen" (a marca "Nova" da grade). Toda leitura/escrita em try/catch.
export const CELEBRATED_STORAGE_KEY = "bt-achievements-celebrated";
export function wasCelebrated(code: string): boolean;
export function markCelebrated(code: string): void;
```
Uso: `.1` celebra **fast-talker** no chat; `.2` celebra **class-champion** no Início. Cada conquista é celebrada uma vez por aparelho.

### 2.8 Sub-rotas no `app-routes.ts` — dono .1 (Passo 1)

A .1 registra em `SUB_ROUTES` / `SUB_ROUTE_PATTERNS` (o título vira o `h1` no AppHeader; a página não repete o `h1`):

| Rota | Título | Voltar | Dona da página |
|---|---|---|---|
| `/turma` | "Minha turma" | `/ranking` | .2 |
| `/turma/entrar` | "Entrar numa turma" | `/ranking` | .2 |
| `/tutor` | "Tutor de IA" | `/estudar` | .2 |
| `/u/[perfilId]` | dinâmico (`dynamicTitle("Perfil")` + `<SubRouteTitle>` com o nome) | `/ranking` | .1 |
| `/perfil/configuracoes/bloqueados` | "Pessoas bloqueadas" | `/perfil/configuracoes` | .1 |

`/tutor` e `/turma` não acendem item da BottomNav? — `/turma/**` acende **Ranking** (alias, como `/revisao` → Estudar); `/tutor` acende **Estudar**. As salas de chat têm header próprio (não usam `SUB_ROUTES`).

## 3. Mapa de rotas novas

| Rota | Dona | Render | Guarda no servidor | Notas |
|---|---|---|---|---|
| `/chat` (lista) | .1 | ƒ | `requireUser` (layout `(app)`) | mantém a BottomNav |
| `/chat/geral`, `/chat/turma`, `/chat/dm/[conversaId]` | .1 | ƒ | `requireUser` + RLS (`can_access_room`) | modo foco no mobile; ≥ lg 2 colunas |
| `/u/[perfilId]` | .1 | ƒ | `requireUser`; o próprio id → `redirect("/perfil")`; inexistente → `notFound()` | |
| `/perfil/configuracoes/bloqueados` | .1 | ƒ | `requireUser` | |
| `/ranking` | .2 | ƒ | `requireUser` | filtros na URL (`?aba=&periodo=&modo=`) |
| `/turma`, `/turma/entrar` | .2 | ƒ | `requireUser` | sem turma em `/turma` → `/turma/entrar` |
| `/t/[codigo]` | .2 | ƒ | nenhuma (redireciona) | valida o formato antes de montar `?codigo=`; `Disallow: /t/` já existe |
| `/tutor` | .2 | ƒ | `requireUser` | "Em breve" |
| `POST /api/ai/tutor` | .2 | ƒ | flag → Origin → sessão (401 JSON, sem redirect) | SR-FE-23..25, 33 |
| `GET /api/cron/streak-reminder` | .2 | ƒ | Bearer `CRON_SECRET` em tempo constante | fora do matcher do proxy (já está) |
| `/admin/**` (6 seções + detalhe) | .3 | ƒ | `requireAdmin()` no layout **e** em cada página e Server Action | aluno → 404; aal1 → MFA |

## 4. Regras de dados (valem para todos)

- Erros do banco: `translateDbError` / `dbErrorCode` de `@/lib/errors`; nunca `error.message` cru (SR-FE-27). Se o UX tiver microcopy mais específica para um código, use a do UX.
- `ACCOUNT_BANNED` vindo de qualquer chamada → `handleAccountBanned()` (`@/lib/auth/banned`) no servidor, ou navegação para `/conta-bloqueada` no cliente.
- Suspensão = só o chat (D-A5): `get_home_summary().moderation.suspended_until` ou `profiles.suspended_until` (própria linha); mensagem com `chatSuspendedMessage()`.
- Server Actions: `requireUser()`/`requireAdmin()` antes de qualquer efeito, Zod com tamanhos máximos e `.strict()`, retorno DTO mínimo (SR-FE-06). Nenhum `getSession()` no servidor (SR-FE-05).
- **Zod nunca no bundle do cliente**: constantes e tipos usados por componentes cliente vêm de módulos puros sem Zod (lição da Onda 2: +88 KB gzip).
- Conteúdo de usuário (mensagens, nomes, motivos, denúncias, respostas de IA) é **texto puro** renderizado pelo React: sem `dangerouslySetInnerHTML`, sem linkify/markdown, URL nunca vira `<a>` (SR-FE-15). Nenhum `href`/`src`/`style`/classe montado de dado de usuário — avatar e emblema só pelas allow-lists (SR-FE-16).
- Logs de servidor sem e-mail, token, corpo de mensagem ou texto enviado à IA (SR-FE-27).
- Cores, espaços, raios, sombras, tipografia: só tokens (`src/styles/tokens.css` / classes do tema). Nada de hex solto.
- Realtime: **só a sala aberta**, canal com `filter: room_id=eq.<id>`; sair da sala remove o canal (ADR-006, RNF-05).
- Listas que crescem (mensagens, auditoria): paginação por cursor (`created_at`/`id`), com limite máximo.
- Datas/horas exibidas em `America/Sao_Paulo`, formato pt-BR.

## 5. Mapeamento de nomes do design para o banco

| Design (UX) | Banco |
|---|---|
| motivo de denúncia `offense` · `spam` · `scam` · `sexual_violent` · `personal_data` · `other` | enum `report_reason`: `harassment` · `spam` · `scam` · `hate` · `sexual` · `other` — use `harassment` (ofensa/assédio), `hate` (discurso de ódio) e `sexual` (conteúdo sexual/violento); "dados pessoais" → `other` com o prefixo "[dados pessoais] " em `details` |
| erros `chat_filtered`, `chat_blocked`, `chat_banned`… (UX) | códigos de `docs/dados/erros.md` §2.5 (`CHAT_PROFANITY`, `DM_UNAVAILABLE`, `ACCOUNT_BANNED`…) |
| `class_code_invalid` / `class_already_member` / `class_code_rate_limited` (UX) | `join_class_by_code().status` = `invalid_code` / `already_member` / `rate_limited` (erros.md §3.2) |
| "Motivo" obrigatório em ação destrutiva (admin/README) | só as RPCs `admin_ban_user`, `admin_suspend_user`, `admin_delete_message` (`p_reason`) e `admin_resolve_report`/`admin_resolve_content_report` (`p_note`) gravam texto. Nas outras (`admin_move_users`, `admin_set_role`, `admin_regenerate_invite_code`, `admin_set_published`, `admin_delete_user`, `admin_update_settings`) **não peça motivo** (o dado não seria guardado) — pendência §8 |
| ações da auditoria | `action` gravadas: `class.create`, `class.update`, `class.regenerate_code`, `user.move_class`, `user.set_role`, `user.suspend`, `user.lift_suspension`, `user.ban`, `user.unban`, `user.delete`, `account_deleted`, `message.delete`, `message.restore`, `report.resolve`, `content_report.resolve`, `settings.update`, `<tabela>.insert|update|delete` (conteúdo e `profanity_terms`) |

## 6. Coordenação de build, servidores e verificação

- **Só a .2** roda `pnpm build` / `pnpm start` (porta **3100**, a do Playwright). A .1 verifica com `pnpm dev --port 3101`; a .3 com `pnpm dev --port 3102` (o Next 16 grava o dev em `.next/dev`, sem colidir com o build).
- A .2 instala as dependências (`pnpm add`) **no Passo 1**; as outras frentes não mexem em `package.json`/lockfile.
- A .2 acrescenta ao `.env.local` (Passo 1) `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `CRON_SECRET` de desenvolvimento. Quem já está com `pnpm dev` aberto reinicia o servidor depois disso. **Nenhum valor** desses aparece em relatório, log ou commit.
- Durante o trabalho paralelo, `pnpm typecheck`/`pnpm lint` podem quebrar por arquivo de outra frente: filtre a saída pelos seus caminhos, **não edite** o arquivo alheio e cite no relatório. Antes de entregar, rode `pnpm exec prettier --check` e `pnpm exec eslint` nos seus arquivos e `pnpm exec tsc --noEmit` sem erros nos seus arquivos.
- Supabase local já está rodando (API em `http://127.0.0.1:55321`, chaves no `.env.local`). Para Playwright/scripts: `set -a; . ./.env.local; set +a` antes do comando. Contas de teste: crie alunos novos por execução (`signUp` com `terms_version: '2026-10'` e `adult_confirmed: true` — padrão de `tests/e2e/study.spec.ts`).
- **Admin de teste — cada frente usa o seu, nunca o do seed** (fatores TOTP de um admin compartilhado colidiriam entre frentes): crie um aluno novo e promova com a secret key, num script/fixture de teste fora de `src/` (ex.: no scratchpad ou dentro do próprio E2E): `createClient(URL, SUPABASE_SECRET_KEY).from('profiles').update({ role: 'admin' }).eq('id', uid)` — o trigger `profiles_before_write` permite quando `auth.uid()` é nulo. Depois cadastre o TOTP pela UI (`/perfil/configuracoes/seguranca`) ou pela API (`mfa.enroll` → `challengeAndVerify`, `docs/dados/modelo.md` §15.4). Limpeza de fatores: `auth.admin.mfa.deleteFactor` com a secret key (confira o nome do método na versão instalada do supabase-js). O admin do seed (`admin@bitenglish.test`) fica intocado.
- Não pare o Supabase, não rode `pnpm db:reset` (as outras frentes estão usando o banco).

## 7. Nomes acessíveis usados pelo E2E `tests/e2e/social.spec.ts` (contrato .1/.3 → .2)

Quem implementa a tela **usa exatamente** estes nomes (vêm da microcopy do UX). A .2 escreve o E2E contra eles.

| Tela | Elemento | Nome acessível / texto |
|---|---|---|
| `/chat/geral` (.1) | título | `heading` nível 1 "Geral" |
| sala (.1) | lista | `role="log"` |
| sala (.1) | campo | `textbox` "Mensagem" |
| sala (.1) | enviar | `button` "Enviar mensagem" |
| sala (.1) | erro de palavrão | `role="alert"` com o texto "Sua mensagem tem uma palavra que não é permitida aqui. Edite e tente de novo." |
| sala DM (.1) | bloqueio | `role="alert"` com "Não é possível enviar mensagens para esta pessoa." (envio) ou "Não é possível conversar com esta pessoa." (abrir DM) |
| `/u/[id]` (.1) | iniciar DM | `button` "Enviar mensagem" → navega para `/chat/dm/<roomId>` |
| `/u/[id]` (.1) | menu | `button` "Mais ações para {nome}" → `menuitem` "Bloquear {nome}" → ConfirmDialog com `button` "Bloquear" |
| `/admin/turmas` (.3) | criar | `button` "Nova turma" → `dialog` "Nova turma" → `textbox` "Nome da turma", `radio` "Coroa", `radio` "Colorido", `button` "Criar turma" → Toast (`role="status"`) com o nome |
| `/admin/pessoas` (.3) | busca | `searchbox` (ou `textbox`) "Buscar por nome ou e-mail" (termo também aceito em `?q=`) |
| pessoa (.3) | mover | `button` "Mover de turma" → `dialog` "Mover {nome} para outra turma" → `combobox` "Turma de destino" (`<select>` nativo) → `button` "Mover" → Toast "{nome} agora está na {turma}." |
| `/admin/auditoria` (.3) | linhas | texto "Criou turma" e "Moveu de turma" visíveis nas entradas recentes |
| `/perfil/configuracoes/seguranca` (existente) | MFA | fluxo atual de cadastro do TOTP (o E2E lê o segredo exibido e calcula o código, RFC 6238) |

## 8. Lacunas do banco já conhecidas (não bloqueiam; registre como pendência para o lead-dados)

1. **Busca de pessoas por nome** para "Nova mensagem privada" (chat.md › Lista): não existe RPC; aluno não lê `profiles` alheios. → Sheet "Nova" mostra só a dica ("abra o perfil no ranking e toque em Enviar mensagem"). Pendência: `search_public_profiles(p_query text)`.
2. **Não lidas** (`unread_count`) e **prévia da última mensagem** não vêm de `get_my_chat_rooms` (só `last_message_at`). → não lidas por aparelho (localStorage: último `created_at` visto por sala); prévia por consulta `limit 1` por sala (em paralelo, no máximo 20 salas). Pendência: colunas na RPC.
3. **Perfil público** de outro aluno: só `get_public_profiles` (nome + avatar). Nível, turma e conquistas alheias não são legíveis. → `/u/[id]` mostra o que existe. Pendência: `get_public_profile(p_id uuid)`.
4. **Motivo** nas RPCs admin sem `p_reason` (§5). Pendência: `p_reason` em `admin_move_users`, `admin_set_role`, `admin_regenerate_invite_code`, `admin_set_published`, `admin_delete_user`.
5. **Idempotência do envio** (`client_id`) não existe em `messages`. → reenvio de bolha falha só reenvia se o erro foi de rede antes da resposta; registre o risco.

Achou outra lacuna → mesma regra: UI com o que existe + pendência no relatório.

## 9. Qualidade (lições das Ondas 1–2 que valem para todos)

- **axe 4.14 `label-content-name-mismatch` (serious)**: botão/link com `aria-label` diferente do texto visível falha. Prefira o nome vindo do conteúdo; extras por `aria-describedby` apontando para fora do controle; números decorativos por CSS `::before`.
- Rode axe-core (serious/critical = 0) em **toda tela nova**, a 360 px, nos estados principais (vazio, com dados, erro de formulário). O axe está em `node_modules/.pnpm/axe-core@4.14.0/node_modules/axe-core/axe.min.js`; injete com `page.addScriptTag({ path })` num contexto com `bypassCSP: true`.
- Sem CLS: badges e contadores em posição reservada; skeletons com a mesma altura do conteúdo.
- `"use client"` só nas folhas interativas; páginas são Server Components.
- Responsivo 320–1920 px sem scroll horizontal; alvos ≥ 44 px; `prefers-reduced-motion` e o "Reduzir animações" do app respeitados.
- Testes unitários (Vitest + Testing Library) junto do código para a lógica nova e os componentes com estado.
