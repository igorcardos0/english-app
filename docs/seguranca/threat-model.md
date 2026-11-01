# Threat model — BitEnglish (PWA)

## 0. Controle do documento

| Campo | Valor |
|---|---|
| Versão | 1.1 |
| Data | 2026-10-29 |
| Status | Proposto — consolidado e revisado pelo lead-seguranca (O0-SE-01); aguardando aceite do techlead e as decisões da §10 |
| Autores | seguranca-auth-dados (seções 0–7.1, 7.2 até o slot, 7.3 até o slot, 7.4, 10, 11) · seguranca-infra-supplychain (6.9, 6.10, SR-FE-50..69, SR-IN-30..62, 8, 9) · consolidação e revisão: lead-seguranca |
| Aprovação | lead-seguranca → techlead |
| Documento irmão | `docs/seguranca/lgpd.md` (mapa de dados, retenção, exclusão de conta, Termos/Privacidade, incidentes) |

**Changelog**
- 1.1 (2026-10-29) — consolidação pelo lead-seguranca: seções 6.9, 6.10, 8 e 9 e requisitos SR-FE-50..69 / SR-IN-30..62 integrados; SR-IN-63 (SBOM) acrescentado; matcher do `proxy.ts` passa a excluir `/api/cron/` (coerência com SR-FE-19) (o anexo separado deixou de existir); referências "SR-FE-50+"/"SR-IN-30+" trocadas pelos IDs concretos; SR-IN-53 reescrito para não contradizer o chat por Postgres Changes; dono de T-SC-09 corrigido; decisões D-19..D-21 e riscos residuais Médio de plataforma acrescentados à §10.
- 1.0 (2026-10-29) — nomes alinhados às migrations do lead-dados de 2026-10-29. Versão inicial: DFD, ativos, atores, STRIDE (T-AUT, T-RLS, T-XP, T-CHAT, T-ADM, T-INV, T-PUSH, T-IA, T-LGPD), requisitos SR-DA-01..61, SR-FE-01..33, SR-IN-01..12, rastreabilidade dos 6 critérios obrigatórios.

**Como o gate (O4-SE-02) usa este documento**
- Cada `SR-*` recebe um status: `ATENDIDO` (evidência do "Como verificar" anexada) · `PARCIAL` (parte da verificação passa; diga qual) · `NAO_ATENDIDO` (verificação falha) · `NAO_VERIFICADO` (com motivo obrigatório: ex. "depende do projeto de produção, Onda 5").
- `PARCIAL`/`NAO_ATENDIDO` vira achado com a severidade do risco **residual** da pior ameaça ligada; Must não atendido com ameaça de risco inerente Crítico/Alto bloqueia a entrega (PLANO §13).
- "Como verificar" é o critério mínimo; o dono escolhe o nome final do arquivo de teste. Nomes de função marcados "(nome proposto)" podem ser renomeados pelo lead-dados, desde que o comportamento verificado se mantenha e o `docs/dados/modelo.md` registre o nome final.
- Nomes de função, tabela e código de erro foram alinhados às migrations do lead-dados existentes em 2026-10-29 (`supabase/migrations/20261029120000` a `20261029121000`). Códigos de erro citados em minúsculas são ilustrativos: vale o código equivalente da convenção do lead-dados (maiúsculas, ex.: `FORBIDDEN`, `CHAT_BLOCKED`), desde que documentado em `docs/dados/modelo.md`.
- Requisitos de Onda 5 (projeto em nuvem) são verificados no smoke de produção (O5-QA-02) ou ficam `NAO_VERIFICADO` no gate da Onda 4 com motivo.

## 1. Escopo, premissas e fora de escopo

**Escopo**: app Next.js único (App Router) na Vercel Hobby (`gru1`) + Supabase Free (`sa-east-1`): Auth e-mail+senha, Data API (PostgREST) chamada **direto do navegador**, Realtime (Postgres Changes) para o chat, Postgres com RLS/RPCs/triggers/pg_cron, Server Actions e Route Handlers (`/auth/callback`, `/api/cron/streak-reminder`, `/api/push/*`, `/api/ia/*`), service worker (`public/sw.js`), Web Push VAPID, Vercel Cron, tutor de IA (desligado), dados pessoais (LGPD).

**Premissas** (conferidas em 2026-10-29)
| # | Premissa | Fonte |
|---|---|---|
| P-01 | Next.js 16.4.3 (arquivo `proxy.ts`, que substitui `middleware.ts` no Next 16); versão já corrigida para CVE-2025-29927 (corrigida em 15.2.3/14.2.25) | `package.json`; doc Supabase SSR; GHSA-f82v-jwr5-mffw |
| P-02 | Chaves Supabase vigentes: **publishable** (`sb_publishable_…`, papel `anon`/`authenticated`, sujeita a RLS) e **secret** (`sb_secret_…`, papel `service_role`, `BYPASSRLS`). As legadas `anon`/`service_role` (JWT) serão descontinuadas até o fim de 2026. Secret key é recusada (401) quando o `User-Agent` é de navegador, mas isso não protege contra vazamento | supabase.com/docs/guides/api/api-keys |
| P-03 | `@supabase/ssr` guarda a sessão no cookie `sb-<ref>-auth-token`, **legível por JS** (a doc diz que HttpOnly "não é necessário" porque o navegador precisa do refresh token). Consequência: **XSS = roubo de sessão** | supabase.com/docs/guides/auth/server-side/advanced-guide |
| P-04 | No servidor: `getClaims()` verifica o JWT (localmente com chaves assimétricas; com HS256 chama o Auth); `getUser()` consulta o Auth; **nunca** confiar em `getSession()` no servidor | supabase.com/docs/guides/auth/server-side/nextjs |
| P-05 | Access token padrão 1 h (`jwt_expiry = 3600`), refresh token de uso único com intervalo de reuso de 10 s; **não há como revogar um access token antes de expirar** | docs de sessions e signOut |
| P-06 | Recursos de Auth que **não** existem no Free: proteção contra senhas vazadas (HIBP), time-box e timeout de inatividade de sessão, sessão única por usuário. TOTP MFA é gratuito em todos os projetos | supabase.com/pricing; password-security; sessions; auth-mfa/totp |
| P-07 | SMTP embutido: só entrega para membros da equipe do projeto, 2 e-mails/h, "não é para produção" | supabase.com/docs/guides/auth/auth-smtp |
| P-08 | Limites nativos do Auth: sign-up/sign-in 30 req/5 min por IP; verificações 30/5 min por IP; refresh 150/5 min por IP; 60 s entre e-mails de confirmação/recuperação por usuário; CAPTCHA nativo com hCaptcha ou Cloudflare Turnstile (sem restrição de plano na doc) | rate-limits; auth-captcha |
| P-09 | Realtime Postgres Changes aplica RLS de SELECT por assinante; **eventos DELETE não passam por RLS**; Broadcast/Presence só ficam privados com `private: true` + desligar "Allow public access" + policies em `realtime.messages` | realtime/postgres-changes; realtime/authorization |
| P-10 | Postgres concede `EXECUTE` a `PUBLIC` em funções novas; tabelas novas em `public` recebem grants amplos para `anon`/`authenticated` enquanto `auto_expose_new_tables` não for `false` | hardening-data-api; `supabase/config.toml` |
| P-11 | pg_graphql deixou de ser habilitado por padrão em projetos novos (2026) | changelog Supabase #42180 |
| P-12 | Vercel Cron envia `Authorization: Bearer <CRON_SECRET>`; no Hobby roda 1×/dia em qualquer minuto da hora; entrega "best effort", pode **duplicar** ou pular execução; não segue redirect | vercel.com/docs/cron-jobs/manage-cron-jobs |
| P-13 | Server Actions são alcançáveis por POST direto; a doc do Next exige autenticar e autorizar **dentro de cada action**; Next compara `Origin` com `Host` nas actions | nextjs.org/docs/app/guides/data-security |
| P-14 | Público adulto (18+), sem menores no público-alvo; sem upload de arquivos; sem voz | questionário #3, PLANO §4 |

**Fora de escopo deste documento**: implementação; texto jurídico final; testes de intrusão.

## 2. Arquitetura e fluxo de dados

```mermaid
flowchart LR
  subgraph DEV["Dispositivo do usuario - NAO confiavel"]
    BR["Navegador ou PWA"]
    SW["Service worker public/sw.js"]
  end
  subgraph VER["Vercel gru1 - servidor do app"]
    CDN["CDN: landing, termos, privacidade (SSG)"]
    PX["proxy.ts: refresh de sessao"]
    RSC["RSC + Server Actions + DAL server-only"]
    CB["Route Handler /auth/callback"]
    CRONR["Route Handler /api/cron/streak-reminder"]
    PUSHR["Route Handlers /api/push/*"]
    IAR["Route Handlers /api/ia/* (flag)"]
    VC["Vercel Cron diario"]
  end
  subgraph SUP["Supabase sa-east-1 - dados"]
    AUTH["Supabase Auth"]
    API["Data API PostgREST"]
    RT["Realtime"]
    PG[("Postgres + RLS + RPCs + triggers")]
    PGC["pg_cron: retencao"]
  end
  subgraph EXT["Terceiros"]
    WP["Web Push: FCM, Apple, Mozilla"]
    ANT["Anthropic Claude API (desligada)"]
    SMTP["SMTP do Auth"]
    MAIL["Caixa de e-mail do usuario"]
  end
  subgraph GH["GitHub"]
    REPO["Repositorio + Actions"]
  end
  BR -->|"F-01"| CDN
  BR -->|"F-02 cookie sb-*"| PX
  PX --> RSC
  BR -->|"F-03 publishable key"| AUTH
  BR -->|"F-04 publishable key + JWT"| API
  BR <-->|"F-05 wss + JWT"| RT
  PX -->|"F-06 getClaims/JWKS"| AUTH
  RSC -->|"F-07 JWT do usuario"| API
  RSC -->|"F-08 secret key"| AUTH
  AUTH -->|"F-09"| SMTP
  SMTP --> MAIL
  MAIL -->|"F-10 link com code"| CB
  VC -->|"F-11 Bearer CRON_SECRET"| CRONR
  CRONR -->|"F-12 VAPID"| WP
  WP -->|"F-13"| SW
  BR -->|"F-14"| PUSHR
  BR -->|"F-15"| IAR
  IAR -.->|"F-15 se flag ligada"| ANT
  API --> PG
  RT --> PG
  AUTH --> PG
  PGC -->|"F-16"| PG
  REPO -->|"F-17 deploy e migrations"| VER
  REPO -->|"F-17"| SUP
  REPO -->|"F-18 dump semanal"| PG
```

| Fluxo | Origem → destino | Dado | Protocolo | Autenticação | Cruza fronteira? |
|---|---|---|---|---|---|
| F-01 | Navegador → CDN Vercel | landing, termos, privacidade | HTTPS | nenhuma | Sim (internet → Vercel) |
| F-02 | Navegador → proxy/RSC/Server Actions | páginas do app e admin, mutações | HTTPS | cookie `sb-<ref>-auth-token` (JWT + refresh) | Sim |
| F-03 | Navegador → Supabase Auth | e-mail, senha, captcha token, refresh token | HTTPS | publishable key | Sim |
| F-04 | Navegador → Data API | consultas e RPCs (jogo, ranking, chat, perfil) | HTTPS | publishable key + JWT do aluno; RLS | Sim |
| F-05 | Navegador ↔ Realtime | mensagens do chat (Postgres Changes) | WSS | publishable key + JWT; RLS de SELECT | Sim |
| F-06 | proxy/RSC → Supabase Auth | refresh de sessão, JWKS | HTTPS | refresh token / público (JWKS) | Sim (Vercel → Supabase) |
| F-07 | RSC/Server Actions → Data API | consultas e RPCs em nome do aluno | HTTPS | JWT do aluno; RLS | Sim |
| F-08 | Server Actions/Route Handlers → Auth Admin API e Data API | exclusão de conta, ban no Auth, leitura para o cron | HTTPS | **secret key** (service_role) | Sim |
| F-09 | Supabase Auth → SMTP → e-mail | links de confirmação, recuperação, troca de e-mail | SMTP/TLS | credencial SMTP (no painel do Supabase) | Sim (terceiro) |
| F-10 | Link do e-mail → `/auth/callback?code&next` | code PKCE, caminho de retorno | HTTPS | code de uso único | Sim |
| F-11 | Vercel Cron → `/api/cron/streak-reminder` | disparo diário | HTTPS GET | `Authorization: Bearer CRON_SECRET` | Interno à Vercel, mas a rota é pública |
| F-12 | `/api/cron/*` → serviços de push | payload cifrado (RFC 8291), endpoint | HTTPS POST | JWT VAPID (chave privada no servidor) | Sim (terceiro) |
| F-13 | Serviço de push → service worker | notificação | protocolo do navegador | gerenciado pelo navegador | Sim |
| F-14 | Navegador → `/api/push/subscribe` → `push_subscriptions` | endpoint + chaves p256dh/auth | HTTPS | cookie de sessão | Sim |
| F-15 | Navegador → `/api/ia/*` → Anthropic | texto do aluno (sem identificação) | HTTPS | cookie / `ANTHROPIC_API_KEY` | Sim (internacional, só com flag) |
| F-16 | pg_cron → Postgres | expurgo por retenção | interno | papel `postgres` | Não |
| F-17 | GitHub Actions → Vercel/Supabase | build, deploy, migrations (Onda 5) | HTTPS | sem token de plataforma de longa duração no MVP: integração Git da Vercel e CLI com login interativo (SR-IN-60) | Sim |
| F-18 | GitHub Actions → Supabase (pooler) | dump lógico semanal | TLS | senha do banco (segredo do CI) | Sim |

## 3. Ativos

| ID | Ativo | C | I | D | Dono |
|---|---|---|---|---|---|
| A-01 | Chave secreta do Supabase (`SUPABASE_SECRET_KEY`, bypass de RLS) | Crítica | Crítica | Média | lead-infra (guarda) · lead-frontend (uso) |
| A-02 | Chave privada VAPID (`VAPID_PRIVATE_KEY`) | Alta | Média | Baixa | lead-infra · lead-frontend |
| A-03 | `CRON_SECRET` | Alta | Média | Baixa | lead-infra · lead-frontend |
| A-04 | `ANTHROPIC_API_KEY` e orçamento de IA | Alta | Baixa | Média | lead-infra · lead-frontend |
| A-05 | Sessão do aluno (access JWT + refresh token no cookie) | Alta | Alta | Média | lead-frontend |
| A-06 | Conta e sessão do admin (papel `admin`, fator TOTP) | Crítica | Crítica | Alta | lead-dados (`is_admin`) · lead-frontend (`/admin`) |
| A-07 | Dados pessoais: e-mail (só em `auth.users`), nome de exibição, avatar, progresso, IP/UA de logs | Alta | Média | Média | lead-dados |
| A-08 | Mensagens do chat e DMs, bloqueios, denúncias | Alta | Alta | Média | lead-dados |
| A-09 | Integridade de XP, sequência, conquistas e ranking | Baixa | Alta | Média | lead-dados |
| A-10 | Conteúdo publicado (palavras, frases) | Baixa | Alta | Média | lead-dados |
| A-11 | `audit_log` (trilha das ações admin) | Média | Crítica | Média | lead-dados |
| A-12 | Códigos de convite das turmas | Média | Média | Baixa | lead-dados |
| A-13 | Inscrições de push (endpoint é identificador do dispositivo) | Média | Média | Baixa | lead-dados |
| A-14 | Disponibilidade e cotas do plano gratuito (500 MB, 200 conexões Realtime, e-mails/h, invocações) | Baixa | Baixa | Alta | lead-infra |
| A-15 | Configuração do Auth (redirect URLs, SMTP, CAPTCHA, MFA) | Média | Crítica | Alta | lead-infra |
| A-16 | Backups lógicos semanais | Alta | Alta | Alta | lead-infra |

## 4. Atores e superfícies de ataque

| Ator | Capacidade | Motivação típica |
|---|---|---|
| Anônimo | Lê a landing; chama Auth e Data API com a chave publicável (exposta por design) | curiosidade, varredura automática |
| Bot | Cria contas em massa, automatiza chamadas HTTP/RPC, roda por dias | spam/golpe no chat, farm de ranking, força bruta de convites/senhas |
| Aluno | JWT válido; chama qualquer endpoint PostgREST/RPC/Server Action diretamente (DevTools, curl) | usar o app |
| Aluno malicioso | Igual ao aluno + intenção: IDOR, mass assignment, fraude de XP, assédio, XSS, prompt injection | ranking, assédio, golpe |
| Aluno banido/suspenso | JWT ainda válido por até 1 h; refresh token | voltar a escrever/ler |
| Admin | Papel `admin` + AAL2; RPCs `admin_*` | moderar |
| Admin com conta tomada | Senha do admin vazada/phishing/XSS | sabotagem, apagar rastros, exfiltrar dados |
| Dependência comprometida | Código no bundle do cliente ou no servidor (detalhe no slot 6.10) | roubo de sessão/segredos |

**Superfícies**
| Superfície | Itens |
|---|---|
| Data API (tabelas) | `profiles`, `classes`, `class_members`, `levels`, `stages`, `words`, `stage_words`, `sentences`, `game_types`, `game_sessions`, `daily_stats`, `user_stats`, `stage_progress`, `word_progress`, `achievements`, `user_achievements`, `streaks`, `class_join_attempts`, `chat_rooms`, `chat_members`, `messages`, `blocks`, `reports`, `bans`, `profanity_terms`, `push_subscriptions`, `content_reports`, `settings`, `audit_log` (e views que existirem) |
| Data API (RPCs) | aluno: `start_game_session`, `complete_game_session`, `due_reviews`, `get_stage_content`, `get_study_path`, `get_ranking`, `get_home_summary`, `join_class_by_code`, `leave_class`, `get_or_create_direct_room`, `get_my_chat_rooms`, `get_public_profiles`, `report_message`, `report_user`, `report_content`, `save_push_subscription`, `delete_my_account`; helpers de policy: `is_admin`, `can_access_room`, `my_class_id`; admin: `admin_set_role`, `admin_move_users`, `admin_suspend_user`, `admin_lift_suspension`, `admin_ban_user`, `admin_unban_user`, `admin_list_users`, `admin_delete_user`, `admin_delete_message`, `admin_restore_message`, `admin_resolve_report`, `admin_resolve_content_report`, `admin_create_class`, `admin_update_class`, `admin_regenerate_invite_code`, `admin_set_published`, `admin_update_settings`; servidor (`service_role`): `get_streak_reminder_targets`, `purge_expired_data`, `award_weekly_class_champions`; propostas aqui: `consume_ai_quota`, `claim_daily_reminder`, `admin_list_xp_anomalies` |
| Realtime | Postgres Changes de `messages` (canais por sala); Broadcast/Presence só se adotados (privados) |
| Auth | `/auth/v1/signup`, `/token`, `/recover`, `/verify`, `/user`, `/logout`, `/factors` |
| Next.js | `proxy.ts`; Server Actions (todas: POST públicos); `/auth/callback`; `/api/cron/streak-reminder`; `/api/push/subscribe` e `/api/push/unsubscribe`; `/api/ia/*`; páginas `/admin/**` |
| Navegador | service worker (push, offline), formulários públicos (cadastro, login, recuperação), renderização do chat e nomes |

## 5. Metodologia e matriz de risco

STRIDE por componente e por fluxo do DFD (§2). Probabilidade: **Baixa** (exige condição rara/conhecimento específico) · **Média** (atacante motivado com ferramentas comuns) · **Alta** (trivial ou automatizável por bot). Impacto: **Baixo** · **Médio** · **Alto** · **Crítico** (tomada de admin, vazamento em massa de dados pessoais, segredo de servidor exposto).

| Prob. \ Impacto | Baixo | Médio | Alto | Crítico |
|---|---|---|---|---|
| Baixa | Baixo | Baixo | Médio | Alto |
| Média | Baixo | Médio | Alto | Crítico |
| Alta | Médio | Alto | Crítico | Crítico |

Risco inerente = sem as mitigações deste documento. Risco residual = com todos os SR ligados implementados e verificados. "Dono" responde pela implementação da mitigação; quando há dois, a célula diz quem faz o quê.

## 6. STRIDE por componente e fluxo

### 6.1 Autenticação e sessão

| ID | Componente/fluxo | STRIDE | Ameaça (cenário concreto de ataque) | Prob. | Impacto | Risco inerente | Mitigação | Requisitos | Dono | Risco residual |
|---|---|---|---|---|---|---|---|---|---|---|
| T-AUT-01 | Cadastro no Auth (F-03) | S | Bot chama `/auth/v1/signup` com a chave publicável, cria centenas de contas e usa-as para spam/golpe no chat e força bruta de convites | Alta | Alto | Crítico | CAPTCHA Turnstile no Auth; confirmação de e-mail obrigatória; limites nativos por IP; limites do chat e de DM por conta | SR-IN-05, SR-FE-11, SR-IN-02, SR-DA-29, SR-DA-34 | lead-infra (habilitar CAPTCHA e config do Auth) · lead-frontend (widget e `captchaToken`) | Médio |
| T-AUT-02 | Login (F-03) | S | Credential stuffing com listas vazadas contra contas de alunos (o Free não tem proteção de senha vazada) | Alta | Médio | Alto | Limite nativo 30/5 min por IP; CAPTCHA; bloqueio de senhas comuns + HIBP por k-anonimato no cadastro/troca; mensagens genéricas | SR-IN-02, SR-FE-11, SR-FE-12, SR-FE-10 | lead-infra (limites) · lead-frontend (formulários) | Médio |
| T-AUT-03 | Cadastro, login, recuperação | I | Enumeração de e-mails pela diferença de mensagem/status entre e-mail cadastrado e não cadastrado | Média | Baixo | Baixo | Mesma mensagem e mesmo fluxo de tela para os dois casos | SR-FE-10 | lead-frontend | Baixo |
| T-AUT-04 | Cookie `sb-*-auth-token` (F-02) | I, E | XSS em qualquer página lê o cookie (não HttpOnly por design do `@supabase/ssr`) e exfiltra o refresh token, inclusive do admin | Média | Crítico | Crítico | Nenhum HTML de usuário (texto puro); nenhum `href`/`src` de usuário; CSP estrita com nonce (SR-FE-50, SR-FE-51, §8); admin exige AAL2 e sessão ativa; troca de senha encerra outras sessões | SR-FE-15, SR-FE-16, SR-FE-04, SR-DA-16, SR-FE-13, SR-FE-50, SR-FE-51 | lead-frontend | Médio |
| T-AUT-05 | Servidor (proxy, RSC, Server Actions) | S, E | Autorização baseada em `getSession()`: cookie com JWT adulterado (payload trocado) é aceito sem verificação de assinatura | Média | Crítico | Crítico | `getClaims()` com chaves de assinatura assimétricas (ou `getUser()`); RLS como fronteira final | SR-FE-05, SR-IN-03, SR-DA-01 | lead-frontend (DAL) · lead-infra (chaves assimétricas no projeto) | Baixo |
| T-AUT-06 | `signUp` → trigger que cria `profiles` | E | Atacante envia `options.data = {"role":"admin"}` no cadastro e o trigger copia o metadata para `profiles.role` | Alta | Crítico | Crítico | Trigger fixa papel `student` e ignora metadata para autorização; nenhuma policy usa `user_metadata` | SR-DA-09, SR-DA-10 | lead-dados | Baixo |
| T-AUT-07 | `/auth/callback?next=` (F-10) | S | Open redirect: link legítimo de confirmação com `next=//evil.example` leva o aluno, já logado, a página de phishing | Média | Médio | Médio | `next` aceito só como caminho relativo seguro; allow-list exata de redirect no Auth | SR-FE-09, SR-IN-01 | lead-frontend (callback) · lead-infra (allow-list) | Baixo |
| T-AUT-08 | Allow-list de redirect do Auth | S, I | Redirect URLs com curinga `**` ou de preview no projeto de produção deixam o `code` do e-mail ir para um deploy de preview ou host não previsto | Baixa | Alto | Médio | Produção só com URLs exatas; curinga de preview apenas no projeto de staging | SR-IN-01 | lead-infra | Baixo |
| T-AUT-09 | Troca de senha e de e-mail | S | Quem tem uma sessão roubada troca e-mail e senha e toma a conta definitivamente | Média | Alto | Alto | `secure_password_change` + reautenticação; dupla confirmação na troca de e-mail; encerrar as outras sessões após a troca | SR-FE-13, SR-IN-02 | lead-frontend (fluxo) · lead-infra (config) | Baixo |
| T-AUT-10 | JWT após logout/ban (até 1 h) | E | Aluno banido continua escrevendo no chat e jogando com o access token ainda válido | Alta | Médio | Alto | Checagem de ban/suspensão no banco em toda escrita/leitura sensível; ban no Auth impede refresh; admin exige sessão ativa | SR-DA-21, SR-FE-17, SR-DA-16, SR-FE-14 | lead-dados (banco) · lead-frontend (ban no Auth) | Baixo |
| T-AUT-11 | E-mails do Auth (F-09) | D | SMTP embutido não entrega para alunos (só equipe, 2/h): ninguém confirma conta; ou recuperação usada para e-mail bombing | Alta | Médio | Alto | SMTP próprio antes de abrir o cadastro; 60 s entre e-mails por usuário; CAPTCHA na recuperação | SR-IN-04, SR-IN-02, SR-FE-11 | lead-infra | Baixo |
| T-AUT-12 | Política de senha (Free sem HIBP nativo) | S | Aluno usa senha conhecida em vazamentos; atacante entra na primeira tentativa | Média | Médio | Médio | Bloqueio de senhas comuns + consulta HIBP por k-anonimato na Server Action; MFA obrigatória do admin | SR-FE-12, SR-FE-08 | lead-frontend | Baixo |
| T-AUT-13 | Sessões longas (Free sem time-box/inatividade) | S | Refresh token continua válido em celular perdido ou compartilhado | Média | Médio | Médio | "Sair de todos os dispositivos"; troca de senha encerra outras sessões; risco aceito (§10 D-17) | SR-FE-14, SR-FE-13 | lead-frontend | Médio |
| T-AUT-14 | Server Actions e Route Handlers de mutação | T | CSRF: site de terceiros dispara mutação autenticada por cookie (excluir conta, inscrever push) | Baixa | Alto | Médio | Checagem nativa `Origin`×`Host` das Server Actions mantida; Route Handlers só POST e checam `Origin`; `SameSite=Lax`; reautenticação na exclusão | SR-FE-33, SR-FE-04, SR-FE-18 | lead-frontend | Baixo |
| T-AUT-15 | Variáveis de ambiente e bundle | I, E | Dev usa a secret key (ou a `service_role` legada) numa variável `NEXT_PUBLIC_` ou importa o cliente admin num componente cliente: qualquer visitante lê/escreve tudo sem RLS | Média | Crítico | Crítico | Nomenclatura vigente das chaves; secret key só em módulo `server-only`; varredura de `.next/static` no CI (SR-IN-41, §9) | SR-FE-01, SR-FE-02, SR-IN-41 | lead-frontend | Baixo |

### 6.2 RLS e IDOR no acesso direto (Data API e Realtime)

| ID | Componente/fluxo | STRIDE | Ameaça (cenário concreto de ataque) | Prob. | Impacto | Risco inerente | Mitigação | Requisitos | Dono | Risco residual |
|---|---|---|---|---|---|---|---|---|---|---|
| T-RLS-01 | Data API, qualquer tabela (F-04) | I, T | Migration cria tabela sem RLS; com a chave publicável (pública por design) qualquer um faz `GET /rest/v1/<tabela>?select=*` e lê/grava tudo | Média | Crítico | Crítico | RLS em 100 % das tabelas de `public`; `anon` sem privilégios; grants explícitos; checagem SQL no CI | SR-DA-01, SR-DA-02, SR-DA-03, SR-DA-54, SR-IN-43 | lead-dados | Baixo |
| T-RLS-02 | RPCs (F-04) | E | Função nova fica executável por `PUBLIC`/`anon` (padrão do Postgres) e expõe lógica privilegiada | Média | Alto | Alto | Revogar `EXECUTE` padrão; grant por função conforme matriz | SR-DA-03, SR-DA-04 | lead-dados | Baixo |
| T-RLS-03 | Funções `SECURITY DEFINER` | E | `search_path` mutável permite que um objeto homônimo em schema do caminho seja resolvido no lugar do esperado e rode com privilégio do dono | Baixa | Alto | Médio | `SET search_path = ''` e nomes qualificados; helpers em schema `private` | SR-DA-05, SR-DA-06 | lead-dados | Baixo |
| T-RLS-04 | Views | I | View criada pelo `postgres` ignora RLS e devolve linhas de todos (ex.: view de ranking com colunas privadas) | Média | Alto | Alto | `security_invoker = true`; nenhuma referência a `auth.users`; nenhum e-mail em `public` | SR-DA-07, SR-DA-08 | lead-dados | Baixo |
| T-RLS-05 | `profiles` SELECT | I | IDOR: aluno B faz `GET /rest/v1/profiles?id=eq.<A>&select=*` e lê papel, suspensão, fuso e meta de A | Alta | Médio | Alto | Colunas de terceiros limitadas a `id`, `display_name`, `avatar_key` | SR-DA-12, SR-DA-56 | lead-dados | Baixo |
| T-RLS-06 | `profiles` UPDATE | E, T | Mass assignment: `PATCH /rest/v1/profiles?id=eq.<eu>` com `{"role":"admin"}`, `suspended_until=null` ou outro `timezone` | Alta | Crítico | Crítico | Privilégio de UPDATE só nas colunas editáveis (ou trigger que rejeita) | SR-DA-11 | lead-dados | Baixo |
| T-RLS-07 | Tabelas derivadas/controladas | T | INSERT/UPDATE direto em `daily_stats`, `streaks`, `user_achievements`, `word_progress`, `class_members`, `chat_members` | Alta | Alto | Crítico | Nenhum privilégio de escrita para `authenticated`; escrita só por RPC | SR-DA-13 | lead-dados | Baixo |
| T-RLS-08 | Inserts com dono | S | Aluno grava linha com `user_id`/`reporter_id`/`blocker_id` de outro (denúncia, bloqueio ou inscrição de push em nome de outro) | Alta | Médio | Alto | `WITH CHECK (dono = auth.uid())` em toda policy de escrita | SR-DA-14 | lead-dados | Baixo |
| T-RLS-09 | Realtime Postgres Changes (F-05) | I | Assinatura em `messages` sem filtro de sala entrega mensagens de DMs alheias se a policy SELECT falhar; eventos DELETE não passam por RLS | Média | Alto | Alto | RLS de SELECT por participação; publicação só de `messages`; replica identity padrão; assinar só INSERT/UPDATE da sala | SR-DA-36, SR-DA-51 | lead-dados (policies e publicação) · lead-frontend (assinatura filtrada por sala) | Baixo |
| T-RLS-10 | Listagens (F-04) | D, I | `select` sem limite em tabelas grandes ou scraping de perfis/ranking | Média | Médio | Médio | `max_rows`; limites máximos nas RPCs; perfis mínimos | SR-DA-52, SR-DA-12 | lead-dados | Baixo |
| T-RLS-11 | pg_graphql | I | Endpoint GraphQL vira superfície extra (introspecção do esquema) sem uso pelo app | Baixa | Médio | Baixo | Não habilitar a extensão nem expor `graphql_public` | SR-DA-53 | lead-dados | Baixo |
| T-RLS-12 | Conteúdo não publicado | I | Aluno lê palavras/etapas despublicadas (com erro ou impróprias) | Média | Baixo | Baixo | RLS por `published` | SR-DA-45 | lead-dados | Baixo |
| T-RLS-13 | Regressão em migrations futuras | T, I | Policy afrouxada sem perceber numa migration posterior | Média | Alto | Alto | pgTAP tabela × papel no CI; Security Advisor | SR-DA-54, SR-DA-60, SR-IN-43 | lead-dados | Baixo |
| T-RLS-14 | `settings`, `profanity_terms` | I, T | Aluno lê a lista de palavrões para contornar o filtro ou altera limites do chat | Média | Baixo | Baixo | Escrita só por RPC admin; aluno lê só chaves públicas; listas privadas | SR-DA-47, SR-DA-57 | lead-dados | Baixo |
| T-RLS-15 | Erros das RPCs | I | Mensagem de erro do Postgres revela estrutura interna ou dado de outro usuário | Média | Baixo | Baixo | Códigos de erro estáveis sem dados; frontend traduz | SR-DA-55, SR-FE-27 | lead-dados (códigos) · lead-frontend (tradução) | Baixo |
| T-RLS-16 | `content_reports` | D, I | Bot inunda reportes de conteúdo ou aluno lê reportes de outros (texto livre pode conter dado pessoal) | Média | Baixo | Baixo | Limite diário, texto normalizado e curto, leitura só admin | SR-DA-46 | lead-dados | Baixo |

### 6.3 Fraude de XP, sequência e ranking

| ID | Componente/fluxo | STRIDE | Ameaça (cenário concreto de ataque) | Prob. | Impacto | Risco inerente | Mitigação | Requisitos | Dono | Risco residual |
|---|---|---|---|---|---|---|---|---|---|---|
| T-XP-01 | `complete_game_session` | T | Cliente envia `correct=999, items=999` ou `word_results` inflado para ganhar XP | Alta | Médio | Alto | XP calculado só no servidor; contagens consistentes; teto por jogo e diário | SR-DA-24, SR-DA-25 | lead-dados | Baixo |
| T-XP-02 | Replay | T | Reenvia a mesma `session_id` N vezes | Alta | Médio | Alto | Sessão de uso único com trava de linha | SR-DA-23, SR-DA-27 | lead-dados | Baixo |
| T-XP-03 | Corrida | T | Duas chamadas paralelas da mesma sessão antes do commit creditam duas vezes | Média | Médio | Médio | `SELECT … FOR UPDATE` na sessão e no `daily_stats` | SR-DA-27 | lead-dados | Baixo |
| T-XP-04 | Automação | T | Script faz start → espera a duração mínima → complete, até o teto todos os dias, para liderar o ranking | Alta | Médio | Alto | Duração mínima por tipo de jogo; limites de sessões abertas/por hora; teto diário de 600; relatório de anomalias para o admin | SR-DA-22, SR-DA-23, SR-DA-25, SR-DA-28 | lead-dados | Médio |
| T-XP-05 | Leitner e conquistas de palavras | T | `word_results` com palavras de outra etapa ou repetidas para inflar `words-100/500` | Alta | Baixo | Médio | `word_results` ⊂ palavras da etapa, sem duplicatas | SR-DA-24 | lead-dados | Baixo |
| T-XP-06 | Fuso e horário | T | Alterar `timezone` ou relógio do aparelho para ganhar early-bird/night-owl ou salvar a sequência | Alta | Baixo | Médio | Fuso não editável pelo aluno; horário do servidor | SR-DA-11, SR-DA-26 | lead-dados | Baixo |
| T-XP-07 | `start_game_session` | T | Iniciar sessão em etapa bloqueada ou despublicada para pular a trilha | Média | Baixo | Baixo | Validação de etapa publicada e desbloqueada | SR-DA-22 | lead-dados | Baixo |
| T-XP-08 | `get_ranking` | I | Ranking devolve colunas privadas ou mantém banidos no pódio | Média | Baixo | Baixo | Só campos públicos; banidos fora | SR-DA-56 | lead-dados | Baixo |
| T-XP-09 | `game_sessions` (cota de 500 MB) | D | Milhares de sessões abertas enchem o banco gratuito | Média | Médio | Médio | Limites de sessões; retenção de 90 dias | SR-DA-22, SR-DA-49 | lead-dados | Baixo |

### 6.4 Chat (salas, DM, moderação)

| ID | Componente/fluxo | STRIDE | Ameaça (cenário concreto de ataque) | Prob. | Impacto | Risco inerente | Mitigação | Requisitos | Dono | Risco residual |
|---|---|---|---|---|---|---|---|---|---|---|
| T-CHAT-01 | Renderização de mensagens e nomes | T, E | XSS armazenado: mensagem ou nome com `<img onerror>`/`javascript:` renderizado como HTML rouba o cookie de sessão | Média | Crítico | Crítico | Texto puro pelo React; sem `dangerouslySetInnerHTML`, markdown ou linkify; CSP estrita (SR-FE-50, SR-FE-51, §8) | SR-FE-15, SR-FE-16, SR-FE-50, SR-FE-51 | lead-frontend | Baixo |
| T-CHAT-02 | Insert em `messages` | S | Mensagem gravada com `sender_id` de outro aluno | Alta | Médio | Alto | Trigger força `sender_id = auth.uid()`; `WITH CHECK` | SR-DA-29, SR-DA-14 | lead-dados | Baixo |
| T-CHAT-03 | Leitura de DM | I | Aluno consulta/assina `room_id` de DM de terceiros | Média | Alto | Alto | RLS por participação; DM criada só por RPC | SR-DA-36, SR-DA-34 | lead-dados | Baixo |
| T-CHAT-04 | DM entre bloqueados | S, T | Bloqueado (ou quem bloqueou) continua mandando DM por insert direto na Data API, ignorando a UI | Alta | Alto | Crítico | Trigger checa `blocks` nas duas direções a cada mensagem; `get_or_create_direct_room` recusa | SR-DA-35, SR-DA-34 | lead-dados | Baixo |
| T-CHAT-05 | Flood | D | Bot inunda a sala geral (e consome cota do Realtime) | Alta | Médio | Alto | 20/min e 300/dia por aluno; CAPTCHA no cadastro; ban | SR-DA-29, SR-FE-11, SR-DA-21 | lead-dados | Baixo |
| T-CHAT-06 | Filtro de palavrões | T | Evasão com homoglifos (ｆｕｃｋ), zero-width, leet (p0rr4), separadores, bidi | Alta | Baixo | Médio | NFKC + remoção de controle/bidi/zero-width + dobra de caixa/acentos/leet antes do filtro | SR-DA-30, SR-DA-31 | lead-dados | Médio |
| T-CHAT-07 | Golpes e dados pessoais | S, I | Golpista posta link de phishing, chave PIX ou WhatsApp para levar a vítima para fora da plataforma | Alta | Alto | Crítico | Links nunca clicáveis; bloqueio de dados de contato (Should, §10 D-04); denúncia e ban | SR-FE-15, SR-DA-32, SR-DA-37 | lead-dados (bloqueio no trigger) · lead-frontend (render sem link) | Médio |
| T-CHAT-08 | Nome de exibição | S | Nome "Suporte BitEnglish"/"Admin" para golpe ou impersonação | Alta | Alto | Crítico | Nomes reservados com normalização; charset e tamanho | SR-DA-33 | lead-dados | Baixo |
| T-CHAT-09 | DM em massa | I, D | Bot lê o ranking e abre DM com todos os alunos (assédio/spam) | Alta | Médio | Alto | `get_or_create_direct_room` com limite diário e resposta genérica; preferência de DM (§10 D-05) | SR-DA-34 | lead-dados | Médio |
| T-CHAT-10 | Denúncias | R, I | Denúncias em massa para derrubar alguém; ou o denunciado descobre quem denunciou | Média | Médio | Médio | Limite, uma por alvo, denunciante oculto | SR-DA-37 | lead-dados | Baixo |
| T-CHAT-11 | Banido no Realtime | I | Banido continua lendo salas pelo WebSocket aberto | Média | Baixo | Baixo | Ban checado na policy SELECT | SR-DA-21, SR-DA-36 | lead-dados | Baixo |
| T-CHAT-12 | Mensagem apagada | I | Conteúdo apagado pelo admin continua legível via select ou evento UPDATE | Média | Médio | Médio | Corpo substituído na exclusão; cópia só na denúncia | SR-DA-39 | lead-dados | Baixo |
| T-CHAT-13 | Bloqueio | I | Bloqueado descobre o bloqueio consultando `blocks` ou pela mensagem de erro | Média | Baixo | Baixo | Só o bloqueador lê; erro genérico na DM | SR-DA-38, SR-DA-34 | lead-dados | Baixo |
| T-CHAT-14 | Moderação | R | Aluno nega ter enviado; admin nega ter banido | Baixa | Médio | Baixo | Remetente forçado pelo banco; auditoria | SR-DA-29, SR-DA-18 | lead-dados | Baixo |
| T-CHAT-15 | Salas coletivas | I | Assédio continuado na sala geral/turma por quem já foi bloqueado | Média | Baixo | Baixo | UI oculta mensagens de bloqueados (Should); denúncia | SR-FE-32, SR-DA-37 | lead-frontend | Baixo |

### 6.5 Área admin e escalonamento de papel

| ID | Componente/fluxo | STRIDE | Ameaça (cenário concreto de ataque) | Prob. | Impacto | Risco inerente | Mitigação | Requisitos | Dono | Risco residual |
|---|---|---|---|---|---|---|---|---|---|---|
| T-ADM-01 | `/admin` protegido só no proxy | E | Bypass do proxy/middleware (classe do CVE-2025-29927) ou rota esquecida no matcher expõe página admin | Média | Crítico | Crítico | Checagem no servidor em layout, página, action e route handler; `is_admin()` no banco | SR-FE-07, SR-FE-06, SR-DA-17 | lead-frontend (servidor) · lead-dados (banco) | Baixo |
| T-ADM-02 | Server Action admin | E | Aluno extrai o ID da action e faz POST direto | Média | Crítico | Crítico | `requireAdmin()` dentro de cada action; RPC com `is_admin()` | SR-FE-06, SR-FE-07, SR-DA-17 | lead-frontend (`requireAdmin` em cada action) · lead-dados (`is_admin` nas RPCs) | Baixo |
| T-ADM-03 | RPC `admin_*` na Data API | E | Aluno chama `POST /rest/v1/rpc/admin_ban_user` com o próprio JWT | Alta | Crítico | Crítico | `is_admin()` como primeira instrução de toda `admin_*`; grants | SR-DA-17, SR-DA-04 | lead-dados | Baixo |
| T-ADM-04 | Conta admin tomada | S, E | Senha do admin vazada/phishing/XSS: atacante bane, apaga e exporta | Média | Crítico | Crítico | AAL2 obrigatório (`is_admin()` e servidor); sessão ativa; auditoria append-only | SR-DA-16, SR-FE-08, SR-IN-06, SR-DA-18 | lead-dados (`is_admin`) · lead-frontend (fluxo MFA) · lead-infra (MFA no projeto) | Médio |
| T-ADM-05 | `admin_set_role`, ban, suspensão | E, D | Admin (ou bug) rebaixa o último admin ou se auto-bane: ninguém administra | Baixa | Alto | Médio | Sem auto-alteração; último admin protegido | SR-DA-19 | lead-dados | Baixo |
| T-ADM-06 | Promoção a admin | E | Seed com admin de teste aplicado em produção, ou caminho de UI que promove | Baixa | Crítico | Alto | Promoção só por `admin_set_role` ou script; seed só local | SR-DA-20, SR-IN-07, SR-IN-06 | lead-dados (banco) · lead-infra (runbook) | Baixo |
| T-ADM-07 | `audit_log` | R, T | Admin (ou atacante com a conta) apaga ou edita rastros | Média | Alto | Alto | Append-only; gravação na mesma transação | SR-DA-15, SR-DA-18 | lead-dados | Baixo |
| T-ADM-08 | `audit_log` | I | Auditoria guarda e-mail ou texto de mensagens, ampliando exposição e retenção | Média | Médio | Médio | Só ids e códigos de ação | SR-DA-18 | lead-dados | Baixo |
| T-ADM-09 | Ban em uma camada só | E | Ban só no banco: usuário renova sessão indefinidamente; só no Auth: JWT vale até 1 h | Alta | Médio | Alto | Ban no banco (efeito imediato) e no Auth (impede refresh/login) | SR-FE-17, SR-DA-21 | lead-frontend (Auth Admin API) · lead-dados (RLS/RPC) | Baixo |
| T-ADM-10 | `admin_update_settings` | T | Valores absurdos (limite 0 do chat, teto de XP enorme) por erro ou conta tomada | Baixa | Médio | Baixo | Faixas validadas no banco | SR-DA-47 | lead-dados | Baixo |
| T-ADM-11 | "Gerar com IA" | T | Conteúdo gerado impróprio publicado direto | Baixa | Médio | Baixo | Resultado vira rascunho não publicado | SR-FE-26 | lead-frontend | Baixo |

### 6.6 Código de convite de turma

Entropia do formato `XXXX-9X9`, geração por CSPRNG, alfabeto sem ambíguos (letras sem `I` e `O` = 24; dígitos `2-9` = 8; posição central alfanumérica = 32):
24⁴ × 8 × 32 × 8 = 679.477.248 ≈ **2^29,3**. Se as 4 letras vierem de lista de ~200 palavras (ex.: `RAIO`): 200 × 2.048 = 409.600 ≈ **2^18,6**.
Ataque com 50 contas, 50 turmas ativas, 90 dias: com só 10/h/usuário → 1,08 M tentativas → P(acerto) ≈ 1,08 M × 50 / 6,8·10⁸ ≈ **8 %** (CSPRNG) e ≈ 100 % (palavras). Com **10/h e 20/dia** por usuário → 90 mil tentativas → **≈ 0,66 %** (CSPRNG). Exigência: CSPRNG nas 7 posições + 20/dia.

| ID | Componente/fluxo | STRIDE | Ameaça (cenário concreto de ataque) | Prob. | Impacto | Risco inerente | Mitigação | Requisitos | Dono | Risco residual |
|---|---|---|---|---|---|---|---|---|---|---|
| T-INV-01 | `join_class_by_code` | S, E | Força bruta distribuída por várias contas de bot para entrar em turmas alheias (chat e ranking da turma) | Média | Médio | Médio | ~29 bits por CSPRNG; 10/h e 20/dia por usuário; CAPTCHA no cadastro limita contas | SR-DA-40, SR-DA-42, SR-FE-11 | lead-dados | Baixo |
| T-INV-02 | Geração do código | S | Código gerado com `random()` ou lista de palavras: espaço cai para ~2^18 | Média | Médio | Médio | `gen_random_bytes` sobre alfabeto fixo nas 7 posições | SR-DA-42 | lead-dados | Baixo |
| T-INV-03 | Resposta da RPC | I | Oráculo: resposta diferente para inexistente × mal formatado × válido revela códigos ou nome da turma | Média | Baixo | Baixo | Resposta idêntica; códigos de erro estáveis | SR-DA-40, SR-DA-55 | lead-dados | Baixo |
| T-INV-04 | `classes` SELECT | I | Aluno lê `invite_code` de todas as turmas pela Data API | Alta | Médio | Alto | Coluna não legível por aluno | SR-DA-41 | lead-dados | Baixo |
| T-INV-05 | Código divulgado | S | Código postado em público fora da turma | Média | Baixo | Baixo | Regeneração invalida o anterior; admin remove membros | SR-DA-42 | lead-dados | Baixo |

### 6.7 Web Push e rota de cron

| ID | Componente/fluxo | STRIDE | Ameaça (cenário concreto de ataque) | Prob. | Impacto | Risco inerente | Mitigação | Requisitos | Dono | Risco residual |
|---|---|---|---|---|---|---|---|---|---|---|
| T-PUSH-01 | `/api/cron/streak-reminder` (F-11) | S, D | Qualquer um chama a rota pública e dispara envio em massa, esgotando invocações e incomodando alunos | Alta | Médio | Alto | `Authorization: Bearer CRON_SECRET` obrigatório, 401 sem ele, fail-closed | SR-FE-19, SR-IN-12 | lead-frontend (rota) · lead-infra (segredo) | Baixo |
| T-PUSH-02 | Comparação do segredo | S | Comparação com `!==` vaza por tempo; segredo curto adivinhável | Baixa | Médio | Baixo | `timingSafeEqual`; segredo ≥ 32 caracteres aleatórios | SR-FE-19, SR-IN-12 | lead-frontend (comparação) · lead-infra (geração do segredo) | Baixo |
| T-PUSH-03 | Endpoint da inscrição (F-14 → F-12) | T, I | SSRF: aluno registra `https://169.254.169.254/...` ou host interno e o servidor faz POST nele | Média | Alto | Alto | HTTPS + allow-list de hosts de push; revalidação no envio; timeout | SR-FE-21, SR-DA-43 | lead-frontend (rota) · lead-dados (CHECK no banco) | Baixo |
| T-PUSH-04 | `push_subscriptions` | D | Milhares de inscrições por usuário deixam o cron lento e estouram o tempo da função | Média | Médio | Médio | ≤ 5 por usuário; endpoint único; remoção em 404/410 | SR-DA-43, SR-FE-20 | lead-dados (limite e unicidade) · lead-frontend (remoção em 404/410) | Baixo |
| T-PUSH-05 | Cron duplicado | D | Vercel entrega a mesma execução duas vezes; aluno recebe 2 lembretes | Média | Baixo | Baixo | Marcador diário por usuário, reivindicado atomicamente | SR-DA-44, SR-FE-20 | lead-dados (marcador) · lead-frontend (rota) | Baixo |
| T-PUSH-06 | Payload | I | Payload com nome/XP aparece na tela bloqueada e passa por FCM/Apple | Média | Baixo | Baixo | Texto genérico, sem dado pessoal | SR-FE-20 | lead-frontend | Baixo |
| T-PUSH-07 | Chave VAPID privada | S | Chave no bundle permite enviar push em nome do app | Baixa | Médio | Baixo | Só em módulo `server-only`; varredura do bundle | SR-FE-03 | lead-frontend | Baixo |
| T-PUSH-08 | Consentimento | I | Inscrição automática sem gesto do usuário | Média | Baixo | Baixo | Opt-in explícito e revogável | SR-FE-22 | lead-frontend | Baixo |
| T-PUSH-09 | Inscrições alheias | T | Aluno lê ou apaga inscrições de outro pela Data API | Média | Baixo | Baixo | RLS própria; `WITH CHECK` | SR-DA-43, SR-DA-14 | lead-dados | Baixo |

### 6.8 Tutor de IA e chave da Anthropic

| ID | Componente/fluxo | STRIDE | Ameaça (cenário concreto de ataque) | Prob. | Impacto | Risco inerente | Mitigação | Requisitos | Dono | Risco residual |
|---|---|---|---|---|---|---|---|---|---|---|
| T-IA-01 | `/api/ia/*` | D | Flag checada só na UI: POST direto chama a Anthropic e gera custo | Média | Alto | Alto | Flag + chave + usuário ativo checados no servidor antes de qualquer chamada | SR-FE-23 | lead-frontend | Baixo |
| T-IA-02 | Cota | D | Bot faz milhares de chamadas e estoura o orçamento | Alta | Alto | Crítico | Cota diária atômica no banco; limites de entrada/saída; teto de gasto na Anthropic | SR-DA-48, SR-FE-24, SR-IN-11 | lead-dados (cota) · lead-frontend (rota) · lead-infra (teto) | Baixo |
| T-IA-03 | Prompt injection | T | Aluno instrui o modelo a ignorar as regras e gerar conteúdo impróprio ou revelar o prompt | Alta | Baixo | Médio | Prompt de sistema fixo, sem ferramentas, filtro de saída | SR-FE-25 | lead-frontend | Médio |
| T-IA-04 | Saída do modelo | T, E | Resposta com HTML/markdown/link renderizada vira XSS ou phishing | Média | Alto | Alto | Saída tratada como texto puro | SR-FE-25, SR-FE-15 | lead-frontend | Baixo |
| T-IA-05 | `ANTHROPIC_API_KEY` | I | Chave no bundle ou em log | Baixa | Alto | Médio | `server-only`; varredura; workspace com teto | SR-FE-03, SR-IN-11 | lead-frontend (`server-only`) · lead-infra (workspace e teto) | Baixo |
| T-IA-06 | Dados pessoais à Anthropic | I | Prompt inclui nome, e-mail ou histórico identificável: transferência internacional sem transparência | Média | Médio | Médio | Sem dado pessoal no prompt; aviso na Política ao ativar | SR-FE-25, SR-FE-30 | lead-frontend | Baixo |

### 6.9 Cabeçalhos HTTP e CSP

| ID | Componente/fluxo | STRIDE | Ameaça (cenário concreto de ataque) | Prob. | Impacto | Risco inerente | Mitigação | Requisitos | Dono | Risco residual |
|---|---|---|---|---|---|---|---|---|---|---|
| T-HDR-01 | Páginas dinâmicas autenticadas (Início, jogos, chat, admin) | T, I, E | Uma falha de escape (ex.: `dangerouslySetInnerHTML` introduzido por engano no chat) injeta `<img onerror>`/`<script>`; o script lê o cookie `sb-*-auth-token` (não HttpOnly por design) e exfiltra o refresh token, inclusive do admin | Média | Crítico | Crítico | CSP por requisição com `script-src 'self' 'nonce-…' 'strict-dynamic'`, sem `'unsafe-inline'`/`'unsafe-eval'` em produção; nonce aplicado pelo Next a todos os scripts; gate E2E de violações. PoC: `onerror` e `<script>` injetados bloqueados no Chromium e no WebKit | SR-FE-50, SR-FE-51, SR-FE-65 | lead-frontend | Baixo |
| T-HDR-02 | Páginas estáticas SSG (`/`, `/termos`, `/privacidade`, `/offline`) | T, E | Alguém passa a renderizar conteúdo controlável (query string, nome de usuário) numa página estática; como o SSG exige `'unsafe-inline'` em `script-src`, um `onerror` injetado executa e rouba o cookie de sessão de quem estiver logado | Baixa | Crítico | Alto | Lista fechada `STATIC_PATHS`, sem dado de usuário, sem `searchParams`/`cookies()`/`dangerouslySetInnerHTML` nessas páginas; inclusão de rota exige revisão; ainda assim sem `'unsafe-eval'`, com `object-src`/`base-uri`/`frame-ancestors` fechados | SR-FE-53 | lead-frontend | Baixo |
| T-HDR-03 | Scripts de terceiros | T, E | Script de CDN/analytics/widget comprometido (ou trocado no host de origem) roda com os privilégios da origem e lê a sessão | Baixa | Crítico | Alto | CSP só com `'self'` + nonce; nenhum host de terceiro em `script-src`, exceto Cloudflare Turnstile só nas rotas de auth (com nonce); sem analytics no MVP (SR-FE-28) | SR-FE-54 | lead-frontend | Baixo |
| T-HDR-04 | `connect-src` / exfiltração | I | Com `connect-src https://*.supabase.co`, um script injetado envia dados e tokens para um projeto Supabase do atacante (passa pela CSP); sem `connect-src`, para qualquer host | Média | Alto | Alto | `connect-src 'self' https://<ref>.supabase.co wss://<ref>.supabase.co`, montado da env; curinga, caminho e `http:` fora de loopback derrubam o build | SR-FE-55 | lead-frontend | Baixo |
| T-HDR-05 | Clickjacking (excluir conta, Admin › banir/mover) | T | Site do atacante carrega o app num iframe invisível e induz o admin ou o aluno a clicar em "Excluir conta"/"Banir" | Média | Alto | Alto | `frame-ancestors 'none'` + `X-Frame-Options: DENY` em todas as respostas | SR-FE-56 | lead-frontend | Baixo |
| T-HDR-06 | `'unsafe-eval'` em produção | E | O relaxamento de desenvolvimento vaza para produção (variável `isDev` errada) ou a build completa do lottie-web (que usa `eval` no motor de expressões) obriga a liberar `'unsafe-eval'`, reabrindo gadgets string→código | Média | Alto | Alto | `'unsafe-eval'` só com `NODE_ENV=development` (teste unitário); importar apenas `lottie-web/build/player/lottie_light` (zero `eval`, verificado) e animações sem expressões | SR-FE-57, SR-FE-69 | lead-frontend | Baixo |
| T-HDR-07 | Injeção de HTML sem script (dangling markup) | T, I | Injeção de `<base href>`, `<form action>` ou `<object>` redireciona recursos relativos ou o envio de formulário para o host do atacante, sem executar script | Baixa | Alto | Médio | `base-uri 'none'`, `form-action 'self'`, `object-src 'none'`, `default-src 'self'` | SR-FE-50 | lead-frontend | Baixo |
| T-HDR-08 | Transporte (TLS) | I, T | SSL stripping em Wi-Fi público no primeiro acesso por `http://` ao domínio próprio (Onda 5), capturando cookie ou formulário de login | Baixa | Alto | Médio | Vercel redireciona HTTP→HTTPS (308) e já envia HSTS com preload em `*.vercel.app`; app envia `Strict-Transport-Security: max-age=63072000; includeSubDomains` e `upgrade-insecure-requests`; `preload` do domínio próprio só após a decisão de domínio | SR-FE-58 | lead-frontend | Baixo |
| T-HDR-09 | Referer e MIME | I | O `?code=` do callback de auth ou um token de recuperação vai no `Referer` para um site externo; arquivo servido com tipo errado é interpretado como script | Média | Médio | Médio | `Referrer-Policy: strict-origin-when-cross-origin`; `X-Content-Type-Options: nosniff` | SR-FE-59 | lead-frontend | Baixo |
| T-HDR-10 | APIs sensíveis do navegador | I, E | Código injetado ou de terceiro pede câmera, microfone ou geolocalização (o app não usa nenhuma) para phishing de permissão ou coleta | Baixa | Médio | Baixo | `Permissions-Policy` desligando câmera, microfone, geolocalização e demais APIs não usadas; `fullscreen=(self)` | SR-FE-60 | lead-frontend | Baixo |
| T-HDR-11 | Cache do CDN (Vercel) | I | Página RSC, Route Handler ou `'use cache'` com dado do aluno sai com `public`/`s-maxage` e o CDN entrega o ranking/perfil/chat de um aluno para outro | Média | Alto | Alto | Páginas dinâmicas com `private, no-cache, no-store, max-age=0, must-revalidate` (padrão do Next, verificado); Route Handlers com dado pessoal com `private, no-store` explícito; nada por usuário em cache compartilhado | SR-FE-61, SR-FE-67 | lead-frontend | Baixo |
| T-HDR-12 | Service worker (`public/sw.js`) | T, D | `sw.js` cacheado por muito tempo impede publicar correção; um SW que cacheia HTML autenticado mostra a sessão de um aluno a outro no mesmo aparelho; `importScripts` de outro host vira persistência do atacante | Baixa | Alto | Médio | `sw.js` com `Cache-Control: no-cache, no-store, must-revalidate`, CSP própria (`default-src 'self'; script-src 'self'; connect-src 'self'`), escopo `/`, sem `importScripts` externo, cacheia só a página offline e assets estáticos | SR-FE-62 | lead-frontend | Baixo |
| T-HDR-13 | Janelas cross-origin | I | Site do atacante abre o app com `window.open` e usa `window.opener`/XS-Leaks para inferir estado (logado, admin) ou trocar a aba (tabnabbing) | Baixa | Médio | Baixo | `Cross-Origin-Opener-Policy: same-origin`; `Cross-Origin-Resource-Policy: same-origin` | SR-FE-63 | lead-frontend | Baixo |
| T-HDR-14 | Rollout da CSP | D, E | A CSP em enforce quebra Realtime/Lottie em produção e o time "resolve" desligando a CSP ou acrescentando `'unsafe-inline'`/`'unsafe-eval'` (falha aberta) | Média | Alto | Alto | Fase Report-Only no Preview com coleta de violações; enforce só depois do gate E2E verde nos fluxos principais; produção nasce em enforce | SR-FE-64, SR-FE-65 | lead-frontend | Baixo |
| T-HDR-15 | Divulgação de informação | I | `X-Powered-By` e source maps públicos revelam versão e código, facilitando explorar CVE conhecida (ex.: RSC) e achar rotas internas | Média | Médio | Médio | `poweredByHeader: false`; `productionBrowserSourceMaps: false`; varredura de `.next/static` no CI (SR-IN-41) | SR-FE-66 | lead-frontend | Baixo |
| T-HDR-16 | Nonce | S, E | Nonce previsível ou reutilizado (HTML com nonce cacheado no CDN, PPR/`cacheComponents` com shell estático) permite ao atacante injetar `<script nonce="…">` válido | Baixa | Crítico | Alto | Nonce de 128 bits por requisição (`crypto.getRandomValues`); páginas com nonce nunca cacheadas; sem PPR nas rotas com nonce (incompatível segundo a doc do Next 16.4) | SR-FE-51, SR-FE-67 | lead-frontend | Baixo |
| T-HDR-17 | Coletor de relatórios CSP (`/api/csp-report`) | D, T, I | Bot envia milhares de relatórios falsos (enche os logs do Hobby, injeta texto em log) ou relatórios legítimos levam dado pessoal na query string do `document-uri` | Média | Baixo | Baixo | POST só com content-type de relatório, ≤ 8 KiB, amostragem por instância, campos truncados, sem query string, IP ou cookie; existe só na fase Report-Only | SR-FE-68 | lead-frontend | Baixo |
| T-HDR-18 | `src/proxy.ts` (CSP + sessão no mesmo arquivo) | D, S | Combinação errada das duas responsabilidades: o refresh do `@supabase/ssr` cria nova resposta e descarta a CSP (redirect ou `setAll` sem CSP), ou a CSP descarta os cookies renovados (logout aleatório, sessão inconsistente entre servidor e navegador) | Média | Médio | Médio | Padrão validado: cabeçalhos da requisição recriados após `setAll`, CSP aplicada na resposta final, cookies e `Cache-Control` do Supabase copiados também no redirect | SR-FE-52 | lead-frontend | Baixo |

### 6.10 Dependências, CI e plataforma

| ID | Componente/fluxo | STRIDE | Ameaça (cenário concreto de ataque) | Prob. | Impacto | Risco inerente | Mitigação | Requisitos | Dono | Risco residual |
|---|---|---|---|---|---|---|---|---|---|---|
| T-SC-01 | Instalação de dependências (dev e CI) | T, E, I | Pacote malicioso por typosquatting ou conta de mantenedor tomada roda `postinstall`, rouba tokens do desenvolvedor/CI e se propaga (padrão de worms de npm recentes) | Média | Crítico | Crítico | `allowBuilds` explícito + `strictDepBuilds`; `minimumReleaseAge` (o pnpm 12 verifica até o lockfile); `blockExoticSubdeps`; `trustPolicy: no-downgrade`; lockfile congelado; checklist de dependência nova; `pnpm audit signatures` | SR-IN-30, SR-IN-31, SR-IN-32 | lead-infra | Médio |
| T-SC-02 | Dependência de produção vulnerável | E | CVE crítica e explorável em `next`/`react` (precedente: RCE no protocolo RSC, CVE-2025-55182/CVE-2025-66478, CVSS 10.0, App Router afetado) explorada antes da atualização | Média | Crítico | Crítico | `pnpm audit --prod` + OSV-Scanner em PR, push e semanalmente; Dependabot alerts e security updates; SLA de correção (CRÍTICA explorável em 48 h); SBOM de produção para saber na hora se um advisory novo nos afeta | SR-IN-33, SR-IN-34, SR-IN-35, SR-IN-63 | lead-infra | Médio |
| T-SC-03 | Atualização automática | T | Bot de atualização abre PR com versão recém-publicada e maliciosa; merge apressado leva o código ao build | Média | Alto | Alto | Dependabot com `cooldown` ≥ 7 dias (14 para major) + `minimumReleaseAge`; PR passa por todo o gate | SR-IN-30, SR-IN-35 | lead-infra | Baixo |
| T-SC-04 | Segredo no repositório | I | `.env.local`, chave secreta do Supabase ou `CRON_SECRET` é commitada (no histórico, mesmo apagada depois); com o repo público ou vazado, o atacante usa a chave que ignora RLS | Média | Crítico | Crítico | `.gitignore` de `.env*`; gitleaks em árvore + histórico no CI com regras Supabase/VAPID/CRON; push protection quando disponível; segredo detectado = rotação imediata | SR-IN-36, SR-IN-37, SR-IN-45, SR-IN-50 | lead-infra | Médio |
| T-SC-05 | Actions e imagens de terceiros no CI | T, E | Tag de uma action ou imagem é movida para código malicioso (precedente: action `tj-actions/changed-files`, 2025) e o job lê o código ou o token | Baixa | Crítico | Alto | Actions fixadas por SHA de commit (resolvido com `git ls-remote`) e imagens por digest; nenhum segredo nos jobs de scan; lint de workflows no CI | SR-IN-38, SR-IN-40 | lead-infra | Baixo |
| T-SC-06 | Workflows do GitHub Actions | E, T | PR de fork explora `pull_request_target`, interpolação de `${{ github.event.* }}` em `run:` ou token com escrita persistido no checkout para alterar o repositório | Baixa | Alto | Médio | `permissions: contents: read` no topo e por job; `persist-credentials: false`; sem `pull_request_target`; actionlint + zizmor no CI; permissões padrão do repositório só leitura | SR-IN-39, SR-IN-40, SR-IN-61 | lead-infra | Baixo |
| T-SC-07 | Bundle do cliente (`.next/static`) | I | Chave secreta do Supabase, `CRON_SECRET`, VAPID privada ou `ANTHROPIC_API_KEY` vai para o JavaScript do navegador (prefixo `NEXT_PUBLIC_` errado ou import de módulo de servidor) | Média | Crítico | Crítico | Job `client-bundle`: build com valores sentinela e varredura de `.next/static` por sentinelas, `sb_secret_`, `sk-ant-`, PEM e JWT `service_role` | SR-IN-41 | lead-infra | Baixo |
| T-SC-08 | Código do app | T, E | Vulnerabilidade de código (XSS, `eval`, SSRF, segredo literal) entra sem revisão especializada | Média | Alto | Alto | Semgrep OSS com rulesets TypeScript/React/Next.js/segredos, `--error`, sem envio de código | SR-IN-42 | lead-infra | Médio |
| T-SC-09 | Migrations do banco | E, I | Migration nova cria tabela em `public` sem RLS, view sem `security_invoker`, função `SECURITY DEFINER` sem `search_path` ou função executável por `anon`, expondo dados pela chave publicável | Média | Crítico | Crítico | Job `db-security`: Supabase local + `supabase test db` (gate pgTAP do lead-dados, SR-DA-54) + `supabase db advisors --type security` | SR-IN-43, SR-DA-54 | lead-infra (job no CI) · lead-dados (gate pgTAP do SR-DA-54) | Baixo |
| T-SC-10 | Gate de merge | T | Merge direto na `main` com CI vermelho, ou `continue-on-error`/exceção sem prazo para "fazer passar" | Média | Alto | Alto | Checks obrigatórios via ruleset/branch protection quando o plano permitir; exceções só com GHSA, motivo e validade; CODEOWNERS nos arquivos de segurança | SR-IN-34, SR-IN-44, SR-IN-62 | lead-infra | Médio |
| T-PLT-01 | Contas de plataforma (GitHub, Vercel, Supabase, Anthropic, e-mail) | S, E | Phishing ou credential stuffing toma a conta do dono: deploy de código malicioso, leitura do banco inteiro, troca de chaves | Média | Crítico | Crítico | 2FA (TOTP/passkey, sem SMS) em todas as contas, inclusive o e-mail de recuperação; códigos de recuperação no gerenciador; nenhum token de plataforma de longa duração no GitHub | SR-IN-46, SR-IN-60 | lead-infra | Baixo |
| T-PLT-02 | Deploys de Preview na Vercel | I, E | Preview público ligado ao Supabase de produção: branch em teste (ou URL indexada) lê/grava dados reais de alunos; previews descobertos por terceiros | Média | Alto | Alto | 2º projeto Supabase Free (staging) para Preview e Development; Standard Protection com Vercel Authentication nos previews | SR-IN-47, SR-IN-48 | lead-infra | Baixo |
| T-PLT-03 | Variáveis de ambiente da Vercel | I | Segredo com `NEXT_PUBLIC_`, segredo de produção também em Preview/Development, ou valor legível no painel por qualquer membro | Média | Crítico | Crítico | Matriz de env por ambiente; tipo **Secret** (write-only) para segredos; segredos de produção só em Production e diferentes dos demais; valores ≥ 32 caracteres (redação em log de build) | SR-IN-49, SR-IN-57 | lead-infra | Baixo |
| T-PLT-04 | Resposta a vazamento | I | Segredo vaza (log, print, commit) e não há procedimento: rotação demora, fica incompleta ou derruba o app | Média | Alto | Alto | Runbook de rotação por segredo, ensaiado em staging antes do lançamento | SR-IN-50 | lead-infra | Baixo |
| T-PLT-05 | Chaves legadas do Supabase | E | `service_role` legado (JWT de longa duração) continua válido depois da migração para `sb_secret_`; um vazamento antigo dá acesso total e só se revoga trocando o segredo JWT | Baixa | Crítico | Alto | Usar só publishable/secret; desligar `anon`/`service_role` legados; migrar para chaves de assinatura assimétricas e revogar o segredo HS256 (complementa SR-IN-03) | SR-IN-51 | lead-infra | Baixo |
| T-PLT-06 | Data API (PostgREST/GraphQL) em nuvem | I, D | Schemas além de `public` expostos, GraphQL ativo sem uso (introspecção revela o schema) ou consultas sem limite de linhas facilitam enumeração e esgotam o banco do Free | Média | Médio | Médio | Expor só `public`; `pg_graphql` removido se não usado; `max_rows` ≤ 1000; "expor novas tabelas automaticamente" desligado | SR-IN-52 | lead-infra | Baixo |
| T-PLT-07 | Supabase Realtime | I, T | Com "Allow public access" ligado, qualquer pessoa com a chave publicável entra em canais Broadcast/Presence públicos do chat e escuta ou injeta eventos | Média | Alto | Alto | Desligar "Allow public access"; canais `private: true` autorizados por RLS em `realtime.messages`; Postgres Changes respeita RLS | SR-IN-53 | lead-infra | Baixo |
| T-PLT-08 | Conexão direta ao Postgres | E, I | Senha do banco fraca ou reutilizada é descoberta; o atacante conecta na porta pública do Postgres/pooler com acesso total, sem passar por RLS | Baixa | Crítico | Alto | Senha aleatória ≥ 32 caracteres só no gerenciador (o app não usa conexão direta); SSL obrigatório; restrição de rede se o plano permitir | SR-IN-54 | lead-infra | Baixo |
| T-PLT-09 | Backups | D | Sem backup automático no Free: exclusão acidental, migration destrutiva ou conta comprometida apagam os dados sem volta | Média | Alto | Alto | Dump lógico semanal cifrado fora do Supabase, retenção ≤ 35 dias, restauração testada | SR-IN-55 | lead-infra | Médio |
| T-PLT-10 | Disponibilidade nos planos gratuitos | D | Projeto Free pausa após 1 semana sem atividade; flood L7 ou abuso esgota cotas (Realtime 200 conexões, funções) e derruba o app | Alta | Médio | Alto | Alertas de uso e gatilho de upgrade; DDoS automático da Vercel (todos os planos) + Attack Challenge Mode/WAF; checagem de pausa | SR-IN-56 | lead-infra | Médio |
| T-PLT-11 | Logs de plataforma | I | Logs de função/build da Vercel ou do Supabase guardam e-mail, token, corpo de mensagem ou valor de env, visíveis no painel ou em prints compartilhados | Média | Médio | Médio | Nunca logar env/tokens; segredos como tipo Secret ≥ 32 caracteres (redação automática no build); logs sem dado pessoal (SR-FE-27) | SR-IN-57 | lead-infra | Baixo |
| T-PLT-12 | Conta da Anthropic | D, E | Chave da Claude vazada ou abuso do tutor gera custo alto contra o orçamento R$ 0 | Baixa | Alto | Médio | Limite de gasto da organização no Billing abaixo do teto do tier + limite do workspace (SR-IN-11); chave só em Production; 2FA | SR-IN-58 | lead-infra | Baixo |
| T-PLT-13 | Região de processamento | I | Funções na região padrão `iad1` (EUA) processam dado pessoal fora do Brasil sem necessidade (transferência internacional) e somam latência a cada consulta ao Supabase em São Paulo | Média | Baixo | Baixo | `vercel.json` com `"regions": ["gru1"]`; projetos Supabase em São Paulo | SR-IN-59 | lead-infra | Baixo |
| T-PLT-14 | Configuração do repositório GitHub | I, T | Visibilidade decidida sem ajustar os controles: repo público sem secret scanning/push protection, ou privado no Free sem proteção de branch e com Actions com permissão de escrita padrão | Média | Alto | Alto | Checklist por visibilidade; permissões padrão do Actions só leitura; compensação com gitleaks no CI e hook local opcional | SR-IN-45, SR-IN-61 | lead-infra | Baixo |

#### Notas de plataforma (conferidas na documentação oficial em 2026-10-29)

| Plataforma | Fato usado nos requisitos | Status | Fonte |
|---|---|---|---|
| Vercel | Proteção de deploy **Standard Protection** (protege tudo menos os domínios de produção) e **All Deployments** estão em todos os planos; combinam com **Vercel Authentication**. Password Protection **não** existe no Hobby; Trusted IPs só Enterprise | Confirmado | https://vercel.com/docs/deployment-protection |
| Vercel | Variáveis por ambiente (Production, Preview, Development); Preview aceita valor por branch; mudanças só valem para novos deploys | Confirmado | https://vercel.com/docs/environment-variables |
| Vercel | Tipos **Config** (legível) e **Secret** (write-only); Secret permitido em Development; valor Secret ≥ 32 caracteres que aparecer no log de build vira `[REDACTED]`; política de equipe "Separate Production Secret Values" (owner) | Confirmado; disponibilidade da política no Hobby **não confirmada** | https://vercel.com/docs/environment-variables/sensitive-environment-variables |
| Vercel | Região padrão das funções `iad1`; Hobby = uma região; `gru1` = São Paulo (`sa-east-1`) | Confirmado | https://vercel.com/docs/functions/configuring-functions/region · https://vercel.com/docs/regions |
| Vercel | Cron: se `CRON_SECRET` existe no projeto, a Vercel envia `Authorization: Bearer <CRON_SECRET>`; GET na URL do deploy de **produção**; user agent `vercel-cron/1.0`; Hobby = 1×/dia com disparo em qualquer minuto da hora; sem nova tentativa; pode duplicar | Confirmado | https://vercel.com/docs/cron-jobs/manage-cron-jobs · https://vercel.com/docs/cron-jobs |
| Vercel | HSTS automático: `*.vercel.app` com `max-age=63072000; includeSubDomains; preload`; domínio próprio com `max-age=63072000` só no host; HTTP→HTTPS 308 não desativável; TLS 1.2/1.3 | Confirmado | https://vercel.com/docs/cdn-security/encryption |
| Vercel | DDoS automático e WAF (regras, IP blocking, Attack Mode) disponíveis em todos os planos | Confirmado; limites de regras do Hobby **não confirmados** | https://vercel.com/docs/vercel-firewall |
| Vercel | Bloqueio por padrão de novos deploys com Next.js vulnerável | **Não confirmado** (só o título de um changelog relacionado foi visto; não usado em requisito) | — |
| Supabase | Free: limite de 2 projetos ativos; pausa após 1 semana de inatividade; 500 MB; 200 conexões Realtime; sem backups automáticos; logs de API/banco por 1 dia; restrições de rede e "SSL enforcement" **não listados** no Free | Confirmado (pricing) | https://supabase.com/pricing |
| Supabase | Backup: só Pro+ tem diário; para o Free a doc recomenda `supabase db dump` periódico guardado fora | Confirmado | https://supabase.com/docs/guides/platform/backups |
| Supabase | Restrições de rede valem só para Postgres e pooler, não para PostgREST/Auth/Storage | Confirmado; disponibilidade no Free **não confirmada** | https://supabase.com/docs/guides/platform/network-restrictions |
| Supabase | SSL enforcement vale para Postgres/pooler (HTTP já é sempre TLS); liga em Database Settings ou `supabase ssl-enforcement update` | Confirmado; disponibilidade no Free **não confirmada** | https://supabase.com/docs/guides/platform/ssl-enforcement |
| Supabase | Chaves `sb_publishable_`/`sb_secret_`; secret key responde 401 quando o User-Agent é de navegador; várias secret keys (uma por componente) para rotacionar só a vazada; `anon`/`service_role` descontinuadas até o fim de 2026 e continuam ativas até serem desligadas | Confirmado | https://supabase.com/docs/guides/api/api-keys |
| Supabase | Migração do segredo JWT para chaves assimétricas: standby → "Rotate keys" → revogar o legado após ≥ 1 h 15 min; desligar `anon`/`service_role` antes de revogar | Confirmado; disponibilidade no Free **não declarada** | https://supabase.com/docs/guides/auth/signing-keys |
| Supabase | Realtime: desligar "Allow public access" força canais privados (`config: { private: true }`, RLS em `realtime.messages`); Postgres Changes respeita RLS | Confirmado | https://supabase.com/docs/guides/realtime/authorization |
| Supabase | Data API: desligar "Automatically expose new tables"; desligar a Data API se não usada | Confirmado | https://supabase.com/docs/guides/api/securing-your-api |
| Supabase | `pg_graphql` deixou de ser habilitado automaticamente em projetos novos (changelog, premissa P-11); local do `max_rows` no painel | pg_graphql: confirmado (changelog); `max_rows` no painel: **não confirmado** (no local: `supabase/config.toml` `[api] max_rows = 1000`, `schemas = ["public"]`) | https://supabase.com/docs/guides/graphql |
| Supabase CLI 2.122.0 | `supabase db advisors --local --type security --fail-on …` (lints do Security Advisor); `supabase test db`; `supabase start -x <serviços>`; `supabase stop --no-backup` | Confirmado (`--help` local) | evidência `supabase-cli-help.txt` |
| GitHub | Secret scanning roda automaticamente e de graça em repositórios públicos | Confirmado | https://docs.github.com/en/code-security/secret-scanning/introduction/about-secret-scanning |
| GitHub | Push protection "for users" vem ligada por padrão (bloqueia push de segredo para repositórios públicos); push protection do repositório exige GitHub Secret Protection | Confirmado; gratuidade para público **não declarada** | https://docs.github.com/en/code-security/secret-scanning/introduction/about-push-protection |
| GitHub | Protected branches, code owners e revisores obrigatórios aparecem como recurso do **Pro** para repositórios privados (Free privado = "conjunto limitado"); Dependabot alerts no Free | Confirmado (página de planos) | https://docs.github.com/en/get-started/learning-about-github/githubs-plans |
| GitHub | Rulesets em repositório público de conta pessoal Free | **Não confirmado** | https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets |
| GitHub | `gitleaks-action` exige `GITLEAKS_LICENSE` (gratuita) para organizações, não para contas pessoais; por isso o CI usa o binário oficial via imagem (sem licença nem action de terceiro) | Confirmado | https://github.com/gitleaks/gitleaks-action |
| Anthropic | Limite de gasto próprio da organização (Billing › Spend limits) abaixo do teto do tier; limites por workspace (não no workspace padrão) | Confirmado | https://platform.claude.com/docs/en/api/rate-limits |

**Matriz de env por ambiente (proposta para o lead-infra, nomes do `docs/infra/env.md`):**

| Variável | Production | Preview | Development (Vercel) / local | Tipo |
|---|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | projeto prod | projeto staging | local (`pnpm db:start`) | Config |
| `NEXT_PUBLIC_SITE_URL` | domínio de produção | URL do preview | `http://localhost:3000` | Config |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | par prod | par de staging (opcional) | opcional | Config |
| `SUPABASE_SECRET_KEY` | secret key **dedicada à Vercel** do projeto prod | secret key do staging | local (`pnpm db:start`), nunca a de prod | **Secret** |
| `CRON_SECRET` | sim (≥ 32 aleatórios) | não | não | **Secret** |
| `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | par prod | par de staging só se testar push | não | **Secret** / Config |
| `ANTHROPIC_API_KEY` | só quando a IA for ligada | não | não | **Secret** |
| `AI_TUTOR_ENABLED` | `false` no MVP | `false` | `false` | Config |
| `CSP_MODE` (nova, servidor) | `enforce` (padrão) | `report-only` até o gate do SR-FE-64, depois `enforce` | ausente (enforce) | Config |

### 6.11 LGPD e privacidade

| ID | Componente/fluxo | STRIDE | Ameaça (cenário concreto de ataque) | Prob. | Impacto | Risco inerente | Mitigação | Requisitos | Dono | Risco residual |
|---|---|---|---|---|---|---|---|---|---|---|
| T-LGPD-01 | Retenção | I | Mensagens e sessões de jogo guardadas indefinidamente (LGPD art. 16; cota de 500 MB) | Alta | Médio | Alto | Jobs pg_cron: chat 180 d, `game_sessions` 90 d; mapa único em `lgpd.md` | SR-DA-49, SR-DA-58 | lead-dados | Baixo |
| T-LGPD-02 | Exclusão de conta | I | Exclusão apaga só o perfil e deixa `auth.users`, push e vínculos | Média | Alto | Alto | Fluxo definido em `lgpd.md` §5 (RPC + Admin API) | SR-DA-50, SR-FE-18 | lead-dados (RPC) · lead-frontend (rota) | Baixo |
| T-LGPD-03 | Exclusão maliciosa | T, D | XSS ou sessão roubada chama `delete_my_account` direto e apaga a conta da vítima | Média | Alto | Alto | Reautenticação obrigatória: `EXECUTE` só para `service_role` com senha conferida no servidor, ou checagem no banco de `amr` de senha com menos de 5 min (SR-DA-50) | SR-DA-50, SR-FE-18 | lead-dados (grant da RPC) · lead-frontend (reautenticação) | Baixo |
| T-LGPD-04 | Logs | I | Server Actions logam e-mail, corpo de mensagem ou token nos logs da Vercel | Média | Médio | Médio | Logs sem dados pessoais nem segredos | SR-FE-27 | lead-frontend | Baixo |
| T-LGPD-05 | Rastreadores | I | Analytics/pixels de terceiros adicionados sem base legal nem consentimento | Baixa | Médio | Baixo | Nenhum rastreador no MVP; só cookies essenciais | SR-FE-28 | lead-frontend | Baixo |
| T-LGPD-06 | Transparência e aceite | R | Sem registro de aceite dos Termos e da declaração 18+; Política sem operadores | Média | Médio | Médio | Aceite com versão e data; páginas com os tópicos de `lgpd.md` | SR-FE-29, SR-DA-59, SR-FE-30 | lead-frontend (UI) · lead-dados (registro) | Baixo |
| T-LGPD-07 | Restauração de backup | I | Restaurar o dump semanal ressuscita dados de quem excluiu a conta | Baixa | Médio | Baixo | Tombstones de contas excluídas reaplicados após restauração; backups expiram | SR-IN-09, SR-DA-61 | lead-infra (procedimento) · lead-dados (tombstone) | Baixo |
| T-LGPD-08 | Incidente | R | Vazamento não comunicado à ANPD e aos titulares no prazo | Baixa | Alto | Médio | Runbook de incidente com prazos e registro | SR-IN-10 | lead-infra | Baixo |
| T-LGPD-09 | Direitos do titular | R | Pedido de acesso/portabilidade sem canal nem prazo | Média | Médio | Médio | Canal do controlador publicado; exportação self-service (Should) | SR-FE-30, SR-FE-31 | lead-frontend | Baixo |
| T-LGPD-10 | Logs do Auth no banco | I | `auth.audit_log_entries` acumula IP e user agent sem prazo | Média | Baixo | Baixo | Retenção definida (decisão §10 D-10/D-15) | SR-IN-08 | lead-infra (config) · lead-dados (job) | Baixo |
| T-LGPD-11 | Staging | I | Cópia de produção (dados reais) no projeto de staging/preview | Baixa | Alto | Médio | Staging só com dados sintéticos; seed de teste nunca em produção | SR-IN-07 | lead-infra | Baixo |

## 7. Requisitos de segurança

### 7.1 Dados (SR-DA)

| ID | Requisito (afirmação verificável) | Prior. (Must/Should) | Dono | Onda | Ameaças | Como verificar | Ref. |
|---|---|---|---|---|---|---|---|
| SR-DA-01 | Toda tabela (e partição) dos schemas expostos pela Data API (`public`) tem RLS habilitada. | Must | lead-dados | 0 | T-AUT-05, T-RLS-01 | Consulta SQL: `select n.nspname, c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind in ('r','p') and not c.relrowsecurity;` retorna 0 linhas (no CI, ver SR-DA-54) | CWE-284; OWASP API1:2023; ASVS V8 |
| SR-DA-02 | O papel `anon` não tem nenhum privilégio em tabelas, views, sequências e funções de `public` (o app não serve dados ao anônimo). | Must | lead-dados | 0 | T-RLS-01 | Consulta SQL: `select table_name, privilege_type from information_schema.role_table_grants where grantee = 'anon' and table_schema = 'public';` = 0 linhas e `select routine_name from information_schema.role_routine_grants where grantee in ('anon','PUBLIC') and routine_schema = 'public';` = 0 linhas; pgTAP como `anon`: `select` em `profiles` → erro 42501 | CWE-284; ASVS V8 |
| SR-DA-03 | Exposição é opt-in: `[api] auto_expose_new_tables = false` no `supabase/config.toml` (e migration com `alter default privileges for role postgres revoke execute on functions from public` e revoke dos grants padrão de tabelas/sequências); cada objeto recebe grant explícito na migration que o cria. | Must | lead-dados | 0 | T-RLS-01, T-RLS-02 | Revisão: `rg -n "auto_expose_new_tables" supabase/config.toml` mostra `false`; consulta `select defaclrole::regrole, defaclobjtype, defaclacl from pg_default_acl;` não mostra `=X/` (EXECUTE para PUBLIC) nem `anon=` | CWE-276; ASVS V13 |
| SR-DA-04 | `EXECUTE` de cada função segue a matriz publicada em `docs/dados/modelo.md`: RPCs de cliente só para `authenticated`; `delete_my_account` e funções do cron só para `service_role`; funções de trigger sem grant a papéis da API. | Must | lead-dados | 0 | T-ADM-03, T-RLS-02 | Consulta SQL em `information_schema.role_routine_grants` (schema `public`) comparada à matriz (diferença = 0); pgTAP `function_privs_are` para cada RPC | CWE-269; ASVS V8 |
| SR-DA-05 | Toda função `SECURITY DEFINER` tem `SET search_path = ''` e usa nomes totalmente qualificados (`public.tabela`, `auth.uid()`). | Must | lead-dados | 0 | T-RLS-03 | Consulta SQL: `select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace where p.prosecdef and n.nspname in ('public','private') and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%');` retorna 0 linhas; lint `0011_function_search_path_mutable` sem achados | CWE-426; ASVS V15 |
| SR-DA-06 | Helpers internos (ex.: `write_audit`, `award_achievement`, `calc_game_xp`, `generate_invite_code`, `delete_user_cascade`, `normalize_chat_text`, `contains_profanity`, funções de trigger) não têm `EXECUTE` para `anon`/`authenticated`; os únicos helpers executáveis pelo cliente são os usados em policies (`is_admin`, `can_access_room`, `my_class_id`, `is_banned`), que só revelam informação sobre o próprio chamador ou sobre o acesso dele; tabelas de contadores (ex.: `class_join_attempts`) sem privilégio para papéis da API. Mover os helpers para um schema `private` não exposto é recomendado. | Must | lead-dados | 0 | T-RLS-03 | Consulta SQL: `select routine_name from information_schema.role_routine_grants where grantee = 'authenticated' and routine_schema = 'public' and routine_name in ('write_audit','award_achievement','calc_game_xp','generate_invite_code','delete_user_cascade','normalize_chat_text','contains_profanity');` = 0 linhas; local: `POST /rest/v1/rpc/write_audit` com JWT de aluno → erro de permissão; `class_join_attempts` sem grants a `anon`/`authenticated` | CWE-749; ASVS V8 |
| SR-DA-07 | Views em `public` têm `security_invoker = true`; não há materialized view nem foreign table em schema exposto; nenhuma view referencia `auth.users`. | Must | lead-dados | 0 | T-RLS-04 | Consulta SQL: `select relname from pg_class where relnamespace = 'public'::regnamespace and ((relkind = 'v' and not coalesce(reloptions @> array['security_invoker=true'], false)) or relkind in ('m','f'));` = 0 linhas; lints `0002_auth_users_exposed`, `0010_security_definer_view`, `0016_materialized_view_in_api` sem achados | CWE-285; ASVS V8 |
| SR-DA-08 | Nenhuma coluna de `public` guarda e-mail ou outro dado copiado de `auth.users` (o e-mail vive só no Auth). | Must | lead-dados | 0 | T-RLS-04 | Consulta SQL: `select table_name, column_name from information_schema.columns where table_schema = 'public' and (column_name ilike '%email%' or column_name ilike '%phone%');` = 0 linhas | CWE-359; ASVS V14 |
| SR-DA-09 | O trigger que cria `profiles` a partir de `auth.users` grava `role = 'student'` sempre, ignora qualquer chave de papel no metadata, valida/normaliza `display_name` (SR-DA-33) e é `SECURITY DEFINER` com `search_path = ''`. | Must | lead-dados | 0 | T-AUT-06 | pgTAP: inserir em `auth.users` com `raw_user_meta_data = '{"role":"admin","display_name":"Ana"}'` → `profiles.role = 'student'` | CWE-269; CWE-915; ASVS V8 |
| SR-DA-10 | Nenhuma policy, função ou view usa `user_metadata`/`raw_user_meta_data` para autorização (só o trigger de cadastro lê `display_name` e os campos de aceite). | Must | lead-dados | 0 | T-AUT-06 | Revisão: `rg -n "user_metadata\|raw_user_meta_data" supabase/migrations` aparece só no trigger de cadastro; lint `0015_rls_references_user_metadata` sem achados | CWE-639; ASVS V8 |
| SR-DA-11 | O aluno só altera em `profiles` as colunas `display_name`, `avatar_key` e `daily_goal_minutes` (privilégio de UPDATE por coluna ou trigger que rejeita); `role`, `suspended_until`, `timezone` e campos de aceite só mudam por RPC admin ou servidor. | Must | lead-dados | 0 | T-RLS-06, T-XP-06 | pgTAP como aluno A: `update profiles set role = 'admin'` / `suspended_until = null` / `timezone = 'Asia/Tokyo'` where id = A → erro 42501 (ou 0 linhas) e valores inalterados; consulta `information_schema.column_privileges` com `grantee = 'authenticated' and privilege_type = 'UPDATE' and table_name = 'profiles'` lista só as 3 colunas | CWE-915; OWASP API3:2023; ASVS V8 |
| SR-DA-12 | De outros alunos, o aluno lê apenas `id`, `display_name` e `avatar_key` (perfil público); os demais campos só do próprio perfil (via colunas permitidas, view `security_invoker` ou RPC). | Must | lead-dados | 0 | T-RLS-05, T-RLS-10 | pgTAP como B: `select role, timezone, suspended_until, daily_goal_minutes from profiles where id = A` → erro 42501 ou 0 linhas; `select id, display_name, avatar_key from profiles where id = A` → 1 linha | CWE-639; OWASP API3:2023; ASVS V8 |
| SR-DA-13 | `authenticated` não tem INSERT/UPDATE/DELETE em `game_sessions`, `daily_stats`, `user_stats`, `stage_progress`, `streaks`, `user_achievements`, `word_progress`, `class_members`, `class_join_attempts`, `chat_rooms`, `chat_members`, `bans`, `audit_log`, `settings`, `classes`, `reports`, `content_reports`; escrita só por RPC. Tabelas de conteúdo e listas (`levels`, `stages`, `words`, `stage_words`, `sentences`, `game_types`, `achievements`, `profanity_terms`) só aceitam escrita direta se as policies de escrita exigirem `is_admin()` e um trigger gravar `audit_log`. | Must | lead-dados | 0 | T-RLS-07 | Consulta SQL: `select table_name, privilege_type from information_schema.role_table_grants where grantee = 'authenticated' and table_schema = 'public' and privilege_type in ('INSERT','UPDATE','DELETE') and table_name in (<lista>);` = 0 linhas; pgTAP: `insert into daily_stats ...` como aluno → 42501; como aluno, `insert into words` e `delete from profanity_terms` → erro de RLS ou 0 linhas afetadas; como admin aal2 → +1 linha em `audit_log` | CWE-602; CWE-284; ASVS V8 |
| SR-DA-14 | Toda policy de INSERT/UPDATE em tabela com dono tem `WITH CHECK` que fixa o dono em `auth.uid()`: `messages.sender_id`, `reports.reporter_id`, `blocks.blocker_id`, `push_subscriptions.user_id`, `content_reports.reporter_id`. | Must | lead-dados | 0 | T-CHAT-02, T-PUSH-09, T-RLS-08 | pgTAP como A: insert em cada tabela com o id de B no campo de dono → erro 42501 (new row violates row-level security policy) | CWE-639; OWASP API1:2023; ASVS V8 |
| SR-DA-15 | `audit_log` é append-only: nenhum papel da API tem UPDATE/DELETE e um trigger rejeita UPDATE/DELETE quando `session_user` não é `postgres` (só o job de retenção pode expurgar). | Must | lead-dados | 0 | T-ADM-07 | pgTAP como admin (aal2) e como `service_role`: `update audit_log set ...` e `delete from audit_log` → erro; `count(*)` antes = depois | CWE-117; CWE-778; ASVS V16 |
| SR-DA-16 | `is_admin()` (SECURITY DEFINER, schema `private`) retorna verdadeiro só se: `profiles.role = 'admin'` para `auth.uid()`, `auth.jwt()->>'aal' = 'aal2'`, a sessão do JWT (`session_id`) ainda existe em `auth.sessions` e o usuário não está banido/suspenso. | Must | lead-dados | 0 | T-ADM-04, T-AUT-04, T-AUT-10 | pgTAP com claims simuladas (`set local request.jwt.claims`): admin aal1 → false; admin aal2 com `session_id` existente → true; aal2 com `session_id` inexistente → false; aluno aal2 → false | CWE-308; CWE-613; ASVS V6, V8 |
| SR-DA-17 | Toda RPC `admin_*` chama `is_admin()` (ou o helper `assert_admin()`) como primeira instrução e falha com código estável `forbidden` (sem efeito colateral) quando falso. | Must | lead-dados | 0 | T-ADM-01, T-ADM-02, T-ADM-03 | pgTAP: para cada função de `select proname from pg_proc where proname like 'admin\_%'`, chamada como aluno → erro `forbidden` e nenhuma linha alterada; a lista testada = a lista do `pg_proc` | CWE-862; OWASP API5:2023; ASVS V8 |
| SR-DA-18 | Toda RPC `admin_*` bem-sucedida grava, na mesma transação, uma linha em `audit_log` com `actor_id`, `action` (código), `target_type`, `target_id`, `created_at` e `details` sem dados pessoais (sem e-mail, sem texto de mensagem). | Must | lead-dados | 0 | T-ADM-04, T-ADM-07, T-ADM-08, T-CHAT-14 | pgTAP: cada `admin_*` executada como admin aal2 → +1 linha em `audit_log` com os campos; revisão: `rg -n "insert into public.audit_log" supabase/migrations` presente em cada `admin_*`; nenhuma coluna `email`/`body` em `audit_log` | CWE-778; ASVS V16 |
| SR-DA-19 | `admin_set_role` recusa alterar o próprio papel e rebaixar o último admin (`last_admin`); `admin_ban_user`/`admin_suspend_user` recusam o próprio usuário e outro admin. | Must | lead-dados | 0 | T-ADM-05 | pgTAP: único admin rebaixa a si → erro; admin bane a si → erro; admin bane outro admin → erro; contagem de admins inalterada | CWE-269; ASVS V8 |
| SR-DA-20 | Não existe caminho de cliente para virar admin além de `admin_set_role`; o 1º admin é promovido por script SQL do runbook (Onda 5); usuários de teste `@bitenglish.test` existem só em `supabase/seed.sql`. | Must | lead-dados | 0 | T-ADM-06 | Revisão: `rg -n "bitenglish.test" supabase/migrations` = 0; consulta `information_schema.column_privileges` sem UPDATE em `profiles.role` para `authenticated`; pgTAP do SR-DA-11 | CWE-269; ASVS V8 |
| SR-DA-21 | Ban/suspensão vale imediatamente no banco, mesmo com JWT válido: um helper de usuário ativo (perfil existente, sem ban ativo em `bans` e `suspended_until` nulo ou passado) é exigido nas policies de SELECT/INSERT de `messages`, no trigger do chat, em `start_game_session`, `complete_game_session`, `join_class_by_code`, `get_or_create_direct_room` e na criação de denúncias. | Must | lead-dados | 0 | T-ADM-09, T-AUT-10, T-CHAT-05, T-CHAT-11 | pgTAP: aluno com ban ativo → `insert into messages` erro `user_banned`; `select` em `messages` = 0 linhas; `start_game_session` e `join_class_by_code` → `user_banned`; após `suspended_until` passado, volta a funcionar; JWT de usuário sem perfil (conta excluída) → mesmas recusas | CWE-613; ASVS V8 |
| SR-DA-22 | `start_game_session(stage_id, game_type)` só cria sessão para usuário ativo, `game_type` conhecido, etapa publicada e desbloqueada para o aluno; grava `started_at` do servidor; limita a 5 sessões abertas e 30 inícios por hora por aluno. | Must | lead-dados | 0 | T-XP-04, T-XP-07, T-XP-09 | pgTAP: etapa não publicada ou bloqueada → erro; 6ª sessão aberta → `too_many_open_sessions`; 31º início na hora → `rate_limited`; `started_at` = `now()` do banco (parâmetro de horário inexistente na assinatura) | CWE-841; OWASP API6:2023; ASVS V2 |
| SR-DA-23 | `complete_game_session` só aceita sessão do próprio `auth.uid()`, em estado aberto (uso único: 2ª chamada → `session_already_completed`), com duração ≥ mínimo do tipo de jogo (tabela em `gamificacao.md`) e ≤ 2 h, medida pelo relógio do servidor. | Must | lead-dados | 0 | T-XP-02, T-XP-04 | pgTAP: completar sessão de B como A → erro; 2ª conclusão → erro e XP inalterado; `started_at` ajustado para abaixo do mínimo → `too_fast`; acima de 2 h → `session_expired` | CWE-837; CWE-294; ASVS V2 |
| SR-DA-24 | `complete_game_session` valida `0 ≤ correct`, `0 ≤ wrong`, `correct + wrong ≤ items ≤ nº de palavras da etapa`, e `word_results` contém só palavras da etapa da sessão, sem duplicatas. | Must | lead-dados | 0 | T-XP-01, T-XP-05 | pgTAP: `correct + wrong > items` → erro; `items` > palavras da etapa → erro; `word_results` com palavra de outra etapa ou repetida → erro; valores negativos → erro | CWE-20; CWE-602; ASVS V2 |
| SR-DA-25 | O XP é calculado só no servidor (a RPC não recebe XP), limitado ao máximo por jogo de `gamificacao.md` e ao teto de 600 XP por dia civil em `America/Sao_Paulo`. | Must | lead-dados | 0 | T-XP-01, T-XP-04 | pgTAP: XP retornado ≤ máximo por jogo; com `daily_stats.xp = 600` no dia, novo jogo credita 0; assinatura da função sem parâmetro de XP (`function_args`) | CWE-602; OWASP API6:2023; ASVS V2 |
| SR-DA-26 | Conquistas de horário (early-bird, night-owl-mode) e o dia da sequência usam `now()` do banco convertido pelo fuso gravado no perfil (não editável pelo aluno); nenhuma RPC recebe horário do cliente. | Must | lead-dados | 0 | T-XP-06 | Revisão: assinaturas de `start_game_session`/`complete_game_session` sem parâmetros de data/hora; pgTAP com `started_at`/`completed_at` gravados entre 05:00 e 08:00 de São Paulo concede early-bird e fora da faixa não concede | CWE-602; ASVS V2 |
| SR-DA-27 | `complete_game_session` trava a sessão (`select … for update`) e a linha do dia em `daily_stats` antes de creditar; chamadas concorrentes creditam no máximo uma vez. | Must | lead-dados | 0 | T-XP-02, T-XP-03 | Teste de concorrência (script Node local com supabase-js): 2 chamadas simultâneas para a mesma sessão → exatamente 1 sucesso e XP do dia aumenta 1 vez; revisão do `for update` | CWE-362; ASVS V2 |
| SR-DA-28 | Existe RPC admin `admin_list_xp_anomalies` (nome proposto) que lista alunos que bateram o teto diário em ≥ 5 dos últimos 7 dias ou cujas sessões ficam sistematicamente a menos de 10 % acima da duração mínima. | Should | lead-dados | 0 | T-XP-04 | pgTAP: seed sintético de aluno no teto 5 de 7 dias → aparece na lista; chamada como aluno → `forbidden` | CWE-799; OWASP API6:2023 |
| SR-DA-29 | O trigger `BEFORE INSERT` de `messages` força `sender_id = auth.uid()`, exige usuário ativo e participação na sala, comprimento 1–500 após normalização, 20 mensagens/min e 300/dia por aluno, e rejeita com códigos estáveis (`user_banned`, `not_member`, `too_long`, `rate_limited`, `daily_limit`, `profanity_blocked`, `blocked`). | Must | lead-dados | 0 | T-AUT-01, T-CHAT-02, T-CHAT-05, T-CHAT-14 | pgTAP: insert com `sender_id` de B grava `sender_id = A` ou falha; 21ª mensagem no minuto → `rate_limited`; 301ª no dia → `daily_limit`; 501 caracteres → `too_long`; sala de turma alheia → `not_member` | CWE-799; CWE-770; OWASP API4:2023; ASVS V2 |
| SR-DA-30 | Antes do filtro e do armazenamento, mensagens e nomes passam por `normalize(texto, NFKC)` e remoção de caracteres de controle (exceto quebra de linha simples), bidi (U+202A–U+202E, U+2066–U+2069) e zero-width (U+200B–U+200D, U+2060, U+FEFF). | Must | lead-dados | 0 | T-CHAT-06 | pgTAP: mensagem com U+202E, U+200B e U+0007 é gravada sem eles; `'ｆｕｃｋ'` (fullwidth) vira `fuck` e é bloqueada | CWE-176; CWE-180; ASVS V1 |
| SR-DA-31 | O filtro de palavrões (PT/EN, `profanity_terms`) compara contra o texto normalizado e dobrado: minúsculas, sem acentos, mapeamento leet (0→o, 1→i, 3→e, 4→a, 5→s, 7→t, @→a, $→s), separadores removidos entre letras isoladas e repetições colapsadas. | Must | lead-dados | 0 | T-CHAT-06 | pgTAP: `p0rr4`, `f.u.c.k`, `fuuuuck`, `FÚCK` → `profanity_blocked`; frase limpa de controle (`I like grapes`) passa | CWE-184; ASVS V2 |
| SR-DA-32 | Mensagens com URL, domínio (`algo.tld`), e-mail, telefone BR (10–13 dígitos com ou sem máscara), CPF ou chave PIX aleatória (UUID) são rejeitadas com `contact_info_blocked`. | Should | lead-dados | 0 | T-CHAT-07 | pgTAP: `meu zap 11 91234-5678`, `acesse bit.ly/x`, `me chama em a@b.com`, um UUID → `contact_info_blocked`; `I am 25 years old` passa | CWE-359; OWASP API6:2023 |
| SR-DA-33 | `display_name`: 2–20 caracteres após normalização (SR-DA-30), só letras Unicode, dígitos, espaço, `_`, `.` e `-`; sem palavrões (SR-DA-31); recusa nomes reservados por igualdade ou contenção após dobra (`admin`, `administrador`, `adm`, `suporte`, `support`, `bitenglish`, `moderador`, `moderator`, `staff`, `oficial`, `sistema`). | Must | lead-dados | 0 | T-CHAT-08 | pgTAP: `Admin`, `ADM1N`, `Suporte BitEnglish`, `mod` + U+200B + `erador`, 1 caractere, 21 caracteres e palavrão → erro `display_name_invalid`/`display_name_reserved`; `Ana_B` passa | CWE-1007; CWE-20; ASVS V2 |
| SR-DA-34 | DMs nascem só pela RPC `get_or_create_direct_room(target_user_id)`: idempotente para o mesmo par; recusa a si mesmo; resposta genérica `dm_unavailable` para alvo inexistente, banido ou com bloqueio em qualquer direção; no máximo 10 novas DMs por dia por aluno (`dm_daily_limit`); `authenticated` não insere direto em `chat_rooms`/`chat_members`. | Must | lead-dados | 0 | T-AUT-01, T-CHAT-03, T-CHAT-04, T-CHAT-09, T-CHAT-13 | pgTAP: insert direto em `chat_rooms` como aluno → 42501; 11ª nova DM no dia → `dm_daily_limit`; alvo inexistente, banido e bloqueado → o mesmo `dm_unavailable`; 2ª chamada do mesmo par → mesmo `room_id` | CWE-204; CWE-799; OWASP API6:2023; ASVS V8 |
| SR-DA-35 | Em sala `direct`, o trigger de `messages` rejeita (`blocked`) toda mensagem quando existe bloqueio em **qualquer** direção entre os dois participantes, a cada mensagem (não só na criação da DM). | Must | lead-dados | 0 | T-CHAT-04 | pgTAP `supabase/tests/chat_blocks.test.sql`: A bloqueia B; B insere na DM A↔B → `blocked`; A insere → `blocked`; A desbloqueia → ambos voltam a enviar | CWE-284; CWE-863; ASVS V8 |
| SR-DA-36 | A policy SELECT de `messages` só devolve linhas de salas em que o leitor participa e está ativo: `general` = qualquer autenticado ativo; `class` = membro da turma; `direct` = os 2 de `chat_members`. | Must | lead-dados | 0 | T-CHAT-03, T-CHAT-11, T-RLS-09 | pgTAP `supabase/tests/rls_messages.test.sql`: como B, `select` em mensagens da DM A↔C → 0 linhas; sala de turma alheia → 0; geral como banido → 0 | CWE-639; OWASP API1:2023; ASVS V8 |
| SR-DA-37 | Denúncias (`report_message`, `report_user`): `reporter_id = auth.uid()`; no máximo 10/h e 30/dia por aluno; uma por (denunciante, mensagem ou pessoa) (`already_reported`); só admin lê `reports` (o denunciado nunca vê quem denunciou). | Must | lead-dados | 0 | T-CHAT-07, T-CHAT-10, T-CHAT-15 | pgTAP: 11ª denúncia na hora → `rate_limited`; repetida → `already_reported`; como denunciado, `select * from reports` → 0 linhas | CWE-799; CWE-359; ASVS V8 |
| SR-DA-38 | `blocks`: o aluno só lê, cria e apaga linhas em que é `blocker_id`; o bloqueado não vê o bloqueio. | Must | lead-dados | 0 | T-CHAT-13 | pgTAP: A bloqueia B; como B, `select * from blocks` → 0 linhas; como A → 1 linha; B tenta `delete` → 0 linhas afetadas | CWE-639; ASVS V8 |
| SR-DA-39 | `admin_delete_message` grava `deleted_at`/`deleted_by` e substitui o corpo por string vazia; uma cópia do texto fica só na denúncia ligada (`reports`, coluna de snapshot gravada no momento da denúncia), legível só por admin. | Must | lead-dados | 0 | T-CHAT-12 | pgTAP: após `admin_delete_message`, membro da sala lê `body = ''` e `deleted_at` preenchido; admin lê o snapshot na denúncia | CWE-212; ASVS V14 |
| SR-DA-40 | `join_class_by_code(code)`: normaliza (trim, maiúsculas); limita a 10 tentativas por hora **e** 20 por dia por usuário (contando sucesso e falha); responde `invalid_code` idêntico para inexistente, mal formatado ou regenerado; um aluno em no máximo uma turma. | Must | lead-dados | 0 | T-INV-01, T-INV-03 | pgTAP: 11ª tentativa na hora → `rate_limited` mesmo com código válido; 21ª no dia → idem; inexistente e `XX` → mesmo `invalid_code`; `' raio-7k2 '` normaliza e entra | CWE-307; CWE-204; OWASP API6:2023; ASVS V2 |
| SR-DA-41 | A coluna `classes.invite_code` não é legível por alunos (só admin, via RPC/view admin). | Must | lead-dados | 0 | T-INV-04 | pgTAP como aluno: `select invite_code from classes` → erro 42501 (privilégio de coluna) ou valor nulo em todas as linhas | CWE-200; OWASP API3:2023; ASVS V8 |
| SR-DA-42 | Códigos de convite são gerados por CSPRNG (`extensions.gen_random_bytes`, nunca `random()` nem lista de palavras) nas 7 posições do formato `XXXX-9X9` sobre alfabeto sem ambíguos (letras sem I e O; dígitos 2–9) — ≈ 29 bits; únicos; regenerados se contiverem termo de `profanity_terms`; `admin_regenerate_invite_code` invalida o anterior na hora. | Must | lead-dados | 0 | T-INV-01, T-INV-02, T-INV-05 | pgTAP: 1.000 códigos casam `^[A-HJ-NP-Z]{4}-[2-9][A-HJ-NP-Z2-9][2-9]$`, sem duplicata e sem termo da lista; após regenerar, o antigo → `invalid_code`; revisão: `rg -n "random\(\)" supabase/migrations` sem uso na geração | CWE-338; CWE-330; ASVS V11 |
| SR-DA-43 | `push_subscriptions` (gravação via `save_push_subscription`): RLS só do próprio usuário; CHECK (ou validação na RPC) no `endpoint` exigindo `https://` e host da allow-list (`fcm.googleapis.com`, `updates.push.services.mozilla.com`, `*.push.apple.com`, `*.notify.windows.com`); `endpoint` único; no máximo 5 por usuário. | Must | lead-dados | 0 | T-PUSH-03, T-PUSH-04, T-PUSH-09 | pgTAP: `save_push_subscription` com endpoint `http://…`, `https://127.0.0.1/…` e `https://evil.example/…` → erro; 6ª inscrição → `too_many_subscriptions`; B não lê nem apaga a de A | CWE-918; CWE-770; OWASP API7:2023 |
| SR-DA-44 | O envio diário é idempotente: RPC `claim_daily_reminder(user_id, day)` (nome proposto, `EXECUTE` só `service_role`) — ou marcação equivalente feita atomicamente por `get_streak_reminder_targets` — registra o usuário como lembrado no dia de São Paulo e não o devolve de novo no mesmo dia. | Must | lead-dados | 0 | T-PUSH-05 | pgTAP: 1ª chamada → true (ou usuário listado); 2ª no mesmo dia → false (ou não listado); como `authenticated` → 42501 | CWE-837; ASVS V2 |
| SR-DA-45 | Aluno lê só `levels`, `stages`, `words`, `stage_words`, `sentences` publicados; escrita só por admin (`admin_set_published` ou policy `is_admin()` auditada, SR-DA-13). | Must | lead-dados | 0 | T-RLS-12 | pgTAP como aluno: `select` em etapa/palavra com `published = false` → 0 linhas; `update words` → 42501 | CWE-284; ASVS V8 |
| SR-DA-46 | `content_reports` (via `report_content`): `reporter_id = auth.uid()`; texto normalizado (SR-DA-30) com até 500 caracteres; até 20 por dia por aluno; só admin lê. | Must | lead-dados | 0 | T-RLS-16 | pgTAP: 21º reporte no dia → `rate_limited`; 501 caracteres → erro; aluno B não lê reporte de A | CWE-770; ASVS V8 |
| SR-DA-47 | `settings`: escrita só por `admin_update_settings`, que valida tipo e faixa de cada chave (ex.: limite do chat 1–60/min, teto diário de XP 100–2000); aluno lê só chaves marcadas como públicas. | Should | lead-dados | 0 | T-ADM-10, T-RLS-14 | pgTAP: aluno `update settings` → 42501; admin com limite 0 ou 1000/min → `invalid_setting`; aluno não lê chave não pública | CWE-20; ASVS V2 |
| SR-DA-48 | Cota diária de IA atômica no banco: `consume_ai_quota()` (nome proposto) incrementa o contador do aluno no dia de São Paulo com `insert … on conflict … do update … where count < limite` e retorna falso no limite (padrão em `settings`). | Must | lead-dados | 0 | T-IA-02 | pgTAP: com limite 20, a 21ª chamada → false e o contador fica em 20 | CWE-770; OWASP API4:2023 |
| SR-DA-49 | Retenção automatizada por pg_cron (`purge_expired_data`): `messages` com mais de 180 dias e `game_sessions` com mais de 90 dias são apagadas diariamente; os demais prazos seguem `lgpd.md` §3. | Must | lead-dados | 0 | T-LGPD-01, T-XP-09 | Consulta `select jobname, schedule, command from cron.job;` lista os jobs; teste: inserir mensagem de 181 d, sessão de 91 d e mensagem de 179 d, executar a função do job → só a de 179 d permanece | CWE-404; LGPD art. 16; ASVS V14 |
| SR-DA-50 | A exclusão de conta não pode ser disparada só com uma sessão roubada: (a) `delete_my_account` com `EXECUTE` só para `service_role`, chamada pelo servidor após reautenticação, **ou** (b) `delete_my_account()` executável por `authenticated` que recusa (`REAUTH_REQUIRED`) se o claim `amr` não tiver o método `password` com horário nos últimos 5 minutos. Nos dois casos aplica exatamente os efeitos por tabela de `lgpd.md` §5 e é idempotente. | Must | lead-dados | 0 | T-LGPD-02, T-LGPD-03 | pgTAP: (a) como `authenticated` → 42501, ou (b) com claims cujo `amr` de senha tem mais de 5 min → `REAUTH_REQUIRED`; caminho válido: depois da chamada, `profiles`, `push_subscriptions`, `class_members`, `blocks` do usuário = 0 linhas e `messages.sender_id` nulo; 2ª chamada não falha | CWE-212; LGPD art. 18 VI; ASVS V14 |
| SR-DA-51 | A publicação `supabase_realtime` contém só `public.messages`; `messages` mantém `REPLICA IDENTITY DEFAULT`; Broadcast/Presence, se usados, só em canais privados com policies em `realtime.messages`. | Must | lead-dados | 0 | T-RLS-09 | Consulta: `select schemaname, tablename from pg_publication_tables where pubname = 'supabase_realtime';` → só `public.messages`; `select relreplident from pg_class where oid = 'public.messages'::regclass;` → `d` | CWE-200; ASVS V8 |
| SR-DA-52 | `[api] max_rows = 1000` é mantido; RPCs de lista têm limite máximo interno (`due_reviews` ≤ 50, paginação de mensagens ≤ 100, ranking ≤ 100). | Must | lead-dados | 0 | T-RLS-10 | Revisão: `rg -n "max_rows" supabase/config.toml` = 1000; pgTAP: `due_reviews(10000)` retorna ≤ 50 linhas | CWE-770; OWASP API4:2023 |
| SR-DA-53 | pg_graphql não é habilitado nas migrations e `graphql_public` sai de `[api] schemas` no `config.toml`. | Should | lead-dados | 0 | T-RLS-11 | Consulta local: `select 1 from pg_extension where extname = 'pg_graphql';` → 0 linhas; revisão de `[api] schemas` | CWE-1188; ASVS V13 |
| SR-DA-54 | A suíte pgTAP cobre cada tabela × papel (`anon`, aluno A, aluno B, admin, banido) e as checagens SQL de SR-DA-01/02/05/07 rodam como teste e falham o CI (job `db-security`, SR-IN-43, §9). | Must | lead-dados | 0 | T-RLS-01, T-RLS-13, T-SC-09 | `supabase test db` verde no CI; revisão: matriz tabela × papel no relatório do lead-dados sem célula vazia | CWE-1164; ASVS V15 |
| SR-DA-55 | RPCs e triggers falham com códigos estáveis (`raise exception using message = '<codigo>'`) sem SQL, nomes de colunas internas ou dados de terceiros na mensagem. | Must | lead-dados | 0 | T-INV-03, T-RLS-15 | Revisão: `rg -n "raise exception" supabase/migrations` sem `%` que interpole dados de outro usuário; pgTAP `throws_ok` com o código esperado em cada caso de erro | CWE-209; ASVS V16 |
| SR-DA-56 | `get_ranking` e `get_home_summary` retornam só campos públicos (posição, `display_name`, `avatar_key`, XP, nome/emblema da turma) e excluem alunos banidos. | Must | lead-dados | 0 | T-RLS-05, T-XP-08 | pgTAP: colunas do resultado = lista acima; aluno com ban ativo não aparece em `get_ranking` | CWE-200; OWASP API3:2023 |
| SR-DA-57 | `profanity_terms` e a lista de nomes reservados não são legíveis por alunos. | Should | lead-dados | 0 | T-RLS-14 | pgTAP como aluno: `select * from profanity_terms` → 42501 ou 0 linhas | CWE-200 |
| SR-DA-58 | `docs/dados/modelo.md` classifica cada coluna com dado pessoal e sua retenção exatamente como o mapa de `docs/seguranca/lgpd.md` §2–§3 (fonte única). | Must | lead-dados | 0 | T-LGPD-01 | Revisão no gate: comparação linha a linha das tabelas pessoais de `modelo.md` com `lgpd.md` → 0 divergências | LGPD art. 37; ASVS V14 |
| SR-DA-59 | O cadastro só cria perfil se o metadata trouxer aceite dos Termos/Privacidade e a declaração 18+; o trigger grava `terms_version`, `terms_accepted_at = now()` e `adult_confirmed = true`, não editáveis pelo aluno. | Must | lead-dados | 0 | T-LGPD-06 | pgTAP: insert em `auth.users` sem os campos de aceite → erro; com os campos → perfil com versão e data; aluno não altera essas colunas (SR-DA-11) | LGPD art. 8º; CWE-20 |
| SR-DA-60 | O Security Advisor (`supabase db advisors`, CLI) no banco local não aponta achado de segurança fora da lista de exceções justificadas em `docs/dados/modelo.md` (ex.: `0029_authenticated_security_definer_function_executable` para RPCs de cliente). | Should | lead-dados | 0 | T-RLS-13 | Execução de `supabase db advisors` (flags conforme a CLI fixada no projeto) salva no relatório do lead-dados; achados de segurança = exceções listadas | CWE-1164; ASVS V13 |
| SR-DA-61 | `delete_my_account` registra um tombstone em `private.deleted_accounts(user_id, deleted_at)` (sem e-mail) para reaplicar exclusões após restauração de backup. | Should | lead-dados | 0 | T-LGPD-07 | pgTAP: após `delete_my_account`, existe 1 linha com o `user_id` e `deleted_at`; tabela sem colunas além dessas | LGPD art. 16; ASVS V14 |

### 7.2 Frontend (SR-FE)

| ID | Requisito (afirmação verificável) | Prior. (Must/Should) | Dono | Onda | Ameaças | Como verificar | Ref. |
|---|---|---|---|---|---|---|---|
| SR-FE-01 | O cliente usa só `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (nomenclatura vigente publishable/secret); não há referência às chaves legadas `anon`/`service_role`. | Must | lead-frontend | 1 | T-AUT-15 | Revisão: `rg -n "ANON_KEY\|SERVICE_ROLE\|service_role" src .env.example` = 0 ocorrências; `rg -n "NEXT_PUBLIC_" src` lista só variáveis do catálogo `docs/infra/env.md` marcadas como públicas | CWE-798; ASVS V13 |
| SR-FE-02 | A secret key (`SUPABASE_SECRET_KEY`, sem prefixo `NEXT_PUBLIC_`) é lida só em um módulo com `import 'server-only'` (sugestão: `src/lib/supabase/admin.ts`), usado apenas em exclusão de conta, ban no Auth e rota de cron. | Must | lead-frontend | 1 | T-AUT-15 | Revisão: `rg -l "SUPABASE_SECRET_KEY" src` = 1 arquivo, que contém `import 'server-only'`; scanner: `rg -n "sb_secret_" .next/static` = 0 após `pnpm build` (job `client-bundle`, SR-IN-41, §9) | CWE-200; CWE-522; ASVS V13 |
| SR-FE-03 | `CRON_SECRET`, `VAPID_PRIVATE_KEY` e `ANTHROPIC_API_KEY` são lidos só em módulos `server-only`; nenhum valor de segredo aparece no bundle. | Must | lead-frontend | 3 | T-IA-05, T-PUSH-07 | Revisão: `rg -l "CRON_SECRET\|VAPID_PRIVATE_KEY\|ANTHROPIC_API_KEY" src` → só arquivos com `import 'server-only'` ou `route.ts`; scanner de segredos em `.next/static` = 0 achados (job `client-bundle`, SR-IN-41) | CWE-200; ASVS V13 |
| SR-FE-04 | A sessão usa `@supabase/ssr` com cookies, renovada no `proxy.ts`; em produção os cookies saem com `Secure`, `SameSite=Lax`, `Path=/`; nenhum token fica em `localStorage`, `sessionStorage` ou IndexedDB; respostas que gravam cookie de sessão levam os cabeçalhos de cache que o `setAll` recebe. | Must | lead-frontend | 1 | T-AUT-04, T-AUT-14 | E2E Playwright: após login, `localStorage`/`sessionStorage` sem chaves `sb-`; `curl -sI` de rota autenticada em produção mostra `Set-Cookie: sb-…; Secure; SameSite=Lax`; revisão: `setAll` repassa `Cache-Control` | CWE-614; CWE-1275; ASVS V7 |
| SR-FE-05 | Toda decisão de autorização no servidor (proxy, RSC, Server Actions, Route Handlers) usa `supabase.auth.getClaims()` (ou `getUser()`); `getSession()` não é usado em código de servidor. | Must | lead-frontend | 1 | T-AUT-05 | Revisão: `rg -n "getSession\(" src` = 0 em arquivos de servidor (`proxy.ts`, `route.ts`, arquivos com `'use server'` ou `server-only`); teste unitário do DAL com cookie de JWT adulterado → não autenticado | CWE-345; CWE-287; ASVS V9 |
| SR-FE-06 | Existe um DAL `server-only` com `requireUser()` e `requireAdmin()`; toda Server Action e Route Handler de mutação chama um deles antes de qualquer efeito, valida a entrada com Zod (tamanhos máximos, chaves desconhecidas recusadas) e devolve DTO mínimo (nunca linha crua do banco). | Must | lead-frontend | 1 | T-ADM-01, T-ADM-02 | Revisão: para cada arquivo de `rg -l "'use server'" src` e cada `route.ts` de mutação, a primeira instrução das funções exportadas é `requireUser`/`requireAdmin`; teste unitário: action com payload extra/maior que o limite → erro de validação | CWE-862; CWE-20; ASVS V4, V8 |
| SR-FE-07 | A área `/admin` é verificada no servidor em `src/app/admin/layout.tsx`, em cada `page.tsx`, em cada Server Action e em cada Route Handler admin (`requireAdmin()`, que confere claims válidas **e** chama `is_admin()` no banco); não admin recebe 404 (`notFound()`); o `proxy.ts` é só a 1ª camada. | Must | lead-frontend | 1 | T-ADM-01, T-ADM-02 | E2E Playwright: aluno em `GET /admin` e em cada subrota → 404; POST direto de uma action admin (ID capturado no bundle) como aluno → erro e nenhuma linha nova em `audit_log`; revisão: `rg -L "requireAdmin" src/app/admin -g "*.tsx" -g "*.ts"` = 0 arquivos com export de página/ação sem a chamada | CWE-862; CWE-285; OWASP API5:2023; ASVS V8 |
| SR-FE-08 | A área admin exige AAL2: `requireAdmin()` recusa claims com `aal` ≠ `aal2`; há fluxo de cadastro e verificação de TOTP (`supabase.auth.mfa.*`) acessível ao admin com AAL1. | Must | lead-frontend | 3 | T-ADM-04, T-AUT-12 | E2E: admin de teste sem TOTP em `/admin` → redirecionado ao cadastro do fator; após verificar o código → acesso; sessão aal1 numa action admin → erro | CWE-308; ASVS V6 |
| SR-FE-09 | `/auth/callback` e qualquer parâmetro `next`/`redirectTo` aceitam só caminho relativo que começa com uma única `/`, sem `//`, `/\`, esquema, `@` ou caracteres de controle (inclusive após decodificar); senão usam `/inicio`. | Must | lead-frontend | 1 | T-AUT-07 | Teste unitário do validador: `//evil.example`, `/\evil.example`, `https://evil.example`, `/%2F%2Fevil.example`, `javascript:alert(1)` → `/inicio`; `/estudar` → `/estudar` | CWE-601; ASVS V2 |
| SR-FE-10 | Cadastro, login e recuperação não revelam se o e-mail existe: login falho → "E-mail ou senha inválidos"; cadastro com e-mail existente e recuperação mostram a mesma tela de "verifique seu e-mail". | Must | lead-frontend | 1 | T-AUT-02, T-AUT-03 | E2E: recuperação com e-mail cadastrado e não cadastrado → mesmo texto e mesmo status; cadastro repetido → mesma tela do cadastro novo | CWE-204; ASVS V6 |
| SR-FE-11 | Os formulários de cadastro, login e recuperação de senha enviam o `captchaToken` do Cloudflare Turnstile (CAPTCHA nativo do Supabase Auth); o widget só carrega nessas páginas. | Must | lead-frontend | 1 | T-AUT-01, T-AUT-02, T-AUT-11, T-CHAT-05, T-INV-01 | E2E em staging com CAPTCHA ligado: cadastro sem token (requisição direta ao `/auth/v1/signup`) → erro de captcha; com o widget → sucesso; revisão: CSP do Turnstile conforme SR-FE-54 e §8.6 | CWE-799; OWASP API6:2023; ASVS V6 |
| SR-FE-12 | Política de senha no cadastro e na troca: mínimo de 8 caracteres (ou o valor decidido em §10 D-03), aceita até ≥ 64, sem regras de composição; uma Server Action recusa senhas da lista local de senhas comuns e senhas presentes no Pwned Passwords (consulta por k-anonimato, só prefixo SHA-1 de 5 caracteres). | Should | lead-frontend | 1 | T-AUT-02, T-AUT-12 | Teste unitário: `12345678` e `password` → recusadas; senha de 64 caracteres aceita; teste com `fetch` simulado confirma que só o prefixo de 5 caracteres sai na requisição | CWE-521; ASVS V6 |
| SR-FE-13 | Troca de senha exige reautenticação (nonce de `reauthenticate()`, com `secure_password_change` ligado) e, ao concluir, chama `signOut({ scope: 'others' })`; troca de e-mail usa a dupla confirmação do Auth. | Must | lead-frontend | 1 | T-AUT-04, T-AUT-09, T-AUT-13 | E2E: troca de senha sem nonce → recusada; após trocar, uma 2ª sessão aberta em outro contexto perde acesso no próximo refresh | CWE-620; CWE-613; ASVS V6, V7 |
| SR-FE-14 | "Sair" chama `signOut()` (escopo global por padrão) e limpa os cookies; Configurações tem "Sair de todos os dispositivos". | Must | lead-frontend | 1 | T-AUT-10, T-AUT-13 | E2E: após sair, o refresh token anterior (capturado) é recusado pelo Auth; cookies `sb-` ausentes | CWE-613; ASVS V7 |
| SR-FE-15 | Mensagens do chat, nomes de exibição, textos de denúncia e respostas de IA são renderizados como texto pelo React: sem `dangerouslySetInnerHTML`, sem biblioteca de markdown/linkify, URLs nunca viram `<a>`. | Must | lead-frontend | 3 | T-AUT-04, T-CHAT-01, T-CHAT-07, T-IA-04 | Revisão: `rg -n "dangerouslySetInnerHTML" src` = 0 (fora da lista de exceções revisada pelo lead-seguranca, ex.: script com nonce); `rg -n "linkify\|react-markdown\|marked" package.json src` = 0; E2E: mensagem `<img src=x onerror=alert(1)>` e `https://x.y` aparecem literais, sem diálogo e sem link | CWE-79; OWASP A03:2021; ASVS V1, V3 |
| SR-FE-16 | Nenhum `href`, `src`, `style` ou nome de classe é montado a partir de conteúdo de usuário; `avatar_key` é mapeado por allow-list fixa para `/brand/avatars/<chave>` com fallback padrão. | Must | lead-frontend | 1 | T-AUT-04, T-CHAT-01 | Revisão: componentes de chat/perfil/ranking sem interpolação de dados de usuário em `href`/`src`/`style`; teste unitário: `avatar_key = 'javascript:alert(1)'` → avatar padrão | CWE-79; CWE-20; ASVS V3 |
| SR-FE-17 | O ban pelo admin, além da RPC `admin_ban_user`, chama a Auth Admin API (`updateUserById` com `ban_duration`) via secret key no servidor, impedindo novo login e refresh; o desbanimento reverte as duas camadas. | Must | lead-frontend | 3 | T-ADM-09, T-AUT-10 | E2E: após banir, o refresh do banido falha e o login é recusado; após desbanir, login volta; revisão: valor de `ban_duration` para desbanir conferido na referência da versão instalada de `@supabase/supabase-js` | CWE-613; ASVS V7, V8 |
| SR-FE-18 | Exclusão de conta: Server Action/Route Handler POST com `requireUser()`, confirmação digitada e senha atual verificada no servidor (cliente Supabase sem persistência) → `delete_my_account` (opção a: com a secret key; opção b: com a sessão recém-reautenticada) → exclusão em `auth.users` (`auth.admin.deleteUser(id)` ou dentro da RPC, conforme `lgpd.md` §5) → limpeza dos cookies → página de confirmação; limitada a 5 tentativas/h por usuário. | Must | lead-frontend | 1 | T-AUT-14, T-LGPD-02, T-LGPD-03 | E2E (fluxo 5 do PLANO §13): senha errada → nada apagado; senha certa → login posterior falha e o perfil some do ranking; consulta local: `auth.users` sem o id | CWE-306; CWE-352; LGPD art. 18 VI; ASVS V6 |
| SR-FE-19 | `/api/cron/streak-reminder` aceita só GET com `Authorization: Bearer <CRON_SECRET>`, comparando os SHA-256 dos dois valores com `crypto.timingSafeEqual`; responde 401 sem cabeçalho, com valor errado ou se `CRON_SECRET` estiver ausente/curto (< 32 caracteres); o `proxy.ts` não redireciona `/api/cron/*`. | Must | lead-frontend | 3 | T-PUSH-01, T-PUSH-02 | `curl -s -o /dev/null -w "%{http_code}" <url>/api/cron/streak-reminder` → 401; com `-H "Authorization: Bearer errado"` → 401; teste unitário com env vazia → 401; revisão: `rg -n "timingSafeEqual" src/app/api/cron` presente e `matcher` do proxy exclui `/api/cron` | CWE-306; CWE-208; OWASP API2:2023; ASVS V4 |
| SR-FE-20 | O envio diário reivindica cada usuário com `claim_daily_reminder` antes de enviar, usa payload genérico sem dado pessoal (ex.: "Sua sequência está esperando"), define TTL e remove a inscrição em 404/410. | Must | lead-frontend | 3 | T-PUSH-04, T-PUSH-05, T-PUSH-06 | Teste de integração local: duas execuções seguidas da rota → 1 envio por usuário; serviço de push simulado respondendo 410 → linha removida; revisão do payload | CWE-359; CWE-837 |
| SR-FE-21 | `/api/push/subscribe` aceita só `https:` sem credenciais, porta padrão e host da allow-list de SR-DA-43 (sem IP literal, `localhost` ou sufixo enganoso), endpoint ≤ 1024 caracteres e chaves `p256dh`/`auth` em base64url com tamanho esperado; o envio revalida o endpoint e usa timeout de 10 s. | Must | lead-frontend | 3 | T-PUSH-03 | Teste unitário do validador: `https://fcm.googleapis.com.evil.example/x`, `https://127.0.0.1/x`, `http://fcm.googleapis.com/x`, `https://user@fcm.googleapis.com/x` → recusados; endpoint real de formato FCM → aceito | CWE-918; OWASP API7:2023; ASVS V4 |
| SR-FE-22 | A permissão de notificação só é pedida após ação explícita do aluno (botão "Ativar lembrete"); Configurações permite desativar, o que cancela a inscrição no navegador e apaga a linha. | Must | lead-frontend | 3 | T-PUSH-08 | E2E: abrir o app não dispara `Notification.requestPermission`; desativar → `push_subscriptions` do usuário = 0 linhas | LGPD art. 8º; CWE-359 |
| SR-FE-23 | Toda rota `/api/ia/*` (e o "Gerar com IA") verifica, antes de importar/chamar o SDK, `AI_TUTOR_ENABLED === 'true'`, `ANTHROPIC_API_KEY` presente e usuário ativo; senão responde 404 sem nenhuma requisição de saída. | Must | lead-frontend | 3 | T-IA-01 | Teste unitário com `fetch` global simulado: flag `false` → 404 e 0 chamadas de rede; E2E com flag desligada: POST em `/api/ia/chat` → 404 | CWE-284; CWE-770; OWASP API4:2023 |
| SR-FE-24 | Com a IA ligada: entrada ≤ 500 caracteres, histórico ≤ 10 turnos, `max_tokens` ≤ 512, timeout 20 s, `consume_ai_quota()` chamado antes da requisição (falso → 429), sem novas tentativas automáticas. | Must | lead-frontend | 3 | T-IA-02 | Teste unitário: entrada de 501 caracteres → 400; cota esgotada (simulada) → 429 sem chamada ao SDK; revisão dos parâmetros | CWE-770; OWASP API4:2023 |
| SR-FE-25 | O prompt de sistema é fixo no servidor, sem ferramentas/tool use, com o texto do aluno delimitado; o prompt não leva nome, e-mail, id ou histórico identificável; a resposta passa pelo filtro de palavrões e é exibida como texto puro. | Must | lead-frontend | 3 | T-IA-03, T-IA-04, T-IA-06 | Revisão do módulo de IA: sem `tools` na chamada, sem campos de perfil no prompt; teste unitário: resposta simulada com `<script>` e link é exibida literal | CWE-1427; CWE-79; ASVS V1 |
| SR-FE-26 | "Gerar com IA" no admin exige `requireAdmin()` + flag e grava o resultado como rascunho não publicado. | Should | lead-frontend | 3 | T-ADM-11 | E2E com SDK simulado: conteúdo gerado aparece com `published = false`; aluno não o vê | CWE-284 |
| SR-FE-27 | Erros devolvidos ao cliente não contêm stack, SQL nem mensagem crua do Postgres (códigos estáveis traduzidos para PT-BR); logs de servidor não contêm e-mail, senha, token, cookie, corpo de mensagem ou texto enviado à IA. | Must | lead-frontend | 1 | T-LGPD-04, T-RLS-15 | Revisão: `rg -n "console\.(log\|error\|warn)" src` sem objetos de requisição, `email`, `password`, `token`, `body`; E2E de erro (código inválido) mostra só a mensagem traduzida | CWE-209; CWE-532; ASVS V16 |
| SR-FE-28 | O MVP não carrega analytics, pixels nem scripts de terceiros (exceto Turnstile nas páginas de auth); só cookies essenciais de sessão, sem banner de consentimento. | Must | lead-frontend | 1 | T-LGPD-05 | E2E Playwright registrando requisições na landing, login, jogo e chat: hosts ∈ {origem do app, projeto Supabase, `challenges.cloudflare.com` só nas páginas de auth} | LGPD art. 7º; CWE-359 |
| SR-FE-29 | O cadastro tem caixas não pré-marcadas para aceite dos Termos/Privacidade (com links e versão) e declaração "tenho 18 anos ou mais"; sem elas o envio é bloqueado; os campos vão no metadata para o trigger (SR-DA-59). | Must | lead-frontend | 1 | T-LGPD-06 | E2E: caixas desmarcadas → botão desabilitado; após cadastro, perfil com `terms_version` e `adult_confirmed` | LGPD art. 8º, art. 9º |
| SR-FE-30 | `/termos` e `/privacidade` cobrem os tópicos de `lgpd.md` §7 (controlador, canal de contato, finalidades, bases legais, operadores, transferência internacional, retenção, direitos, push, 18+) e o rodapé leva a elas. | Must | lead-frontend | 1 | T-IA-06, T-LGPD-06, T-LGPD-09 | Revisão: checklist de `lgpd.md` §7 item a item nas páginas publicadas; E2E: links do rodapé respondem 200 | LGPD art. 9º |
| SR-FE-31 | Configurações tem "Baixar meus dados": Server Action que devolve JSON com perfil, progresso, conquistas, turma, bloqueios feitos e mensagens enviadas ainda retidas, só do próprio usuário. | Should | lead-frontend | 3 | T-LGPD-09 | E2E: o arquivo baixado contém só dados do usuário logado (nenhum `id` de outro aluno além de participantes de DM) | LGPD art. 18 II, V |
| SR-FE-32 | Nas salas geral e da turma, a UI oculta mensagens de quem o aluno bloqueou. | Should | lead-frontend | 3 | T-CHAT-15 | E2E com 2 contas: A bloqueia B; mensagem de B na sala geral não aparece para A | CWE-359 |
| SR-FE-33 | Server Actions mantêm a checagem nativa `Origin`×`Host` (sem `serverActions.allowedOrigins` amplo); Route Handlers de mutação (`/api/push/*`, `/api/ia/*`, exclusão de conta) aceitam só POST e recusam `Origin` diferente do site. | Must | lead-frontend | 1 | T-AUT-14 | `curl -s -X POST -H "Origin: https://evil.example" <url>/api/push/subscribe` com cookie válido → 403; revisão: `rg -n "allowedOrigins" next.config.*` = 0 ou só domínios próprios | CWE-352; ASVS V3 |
| SR-FE-50 | Nas páginas dinâmicas o cabeçalho `Content-Security-Policy` de produção contém exatamente: `default-src 'self'`; `script-src 'self' 'nonce-<n>' 'strict-dynamic'` (sem `'unsafe-inline'`, sem `'unsafe-eval'`); `style-src 'self' 'unsafe-inline'`; `img-src 'self' data: blob:`; `font-src 'self'`; `connect-src` do SR-FE-55; `media-src 'none'`; `worker-src 'self'`; `manifest-src 'self'`; `frame-src 'none'` (ou Turnstile, SR-FE-54); `object-src 'none'`; `base-uri 'none'`; `form-action 'self'`; `frame-ancestors 'none'`; `upgrade-insecure-requests`. | Must | lead-frontend | 1 | T-HDR-01, T-HDR-07, T-AUT-04, T-CHAT-01 | `curl -sI <url>/inicio` (com sessão) mostra o cabeçalho com essas diretivas; teste Vitest de `buildCsp()` com os asserts de §8 (10/10 na PoC) | ASVS 4.0.3 V14.4.3; CWE-79, CWE-1021 |
| SR-FE-51 | O nonce é gerado no `src/proxy.ts` com `crypto.getRandomValues` (≥ 128 bits), é diferente a cada requisição e é aplicado pelo Next a todos os `<script>` da resposta; o root layout não chama `headers()` (para não tornar todas as páginas dinâmicas). | Must | lead-frontend | 1 | T-HDR-01, T-HDR-16, T-AUT-04, T-CHAT-01 | `curl -s -D - <url>/inicio`: o valor de `'nonce-…'` do cabeçalho aparece em 100 % dos `<script>` do HTML e muda entre duas requisições (PoC: 11/11 scripts); `rg -n "headers\(\)" src/app/layout.tsx` = 0 | CWE-330, CWE-79 |
| SR-FE-52 | `src/proxy.ts` concentra CSP e sessão do `@supabase/ssr`: recria os cabeçalhos da requisição após cada `setAll`, aplica a CSP na resposta final (inclusive redirect) e preserva os cookies e os cabeçalhos `Cache-Control`/`Expires`/`Pragma` enviados pelo `setAll`. | Must | lead-frontend | 1 | T-HDR-18 | Teste de integração com Supabase local: requisição a `/inicio` com sessão expirada → resposta com `set-cookie` renovado **e** `content-security-policy` com nonce igual ao do HTML; sem sessão → 307 com CSP (PoC: `poc-cabecalhos-final.txt`) | CWE-693 |
| SR-FE-53 | Só as rotas de `STATIC_PATHS` (`/`, `/termos`, `/privacidade`, `/offline`) recebem a CSP sem nonce (com `'unsafe-inline'` só em `script-src`, sem `'unsafe-eval'`) via `next.config` `headers()`; essas páginas não leem `searchParams`, `cookies()`, `headers()` nem renderizam conteúdo de usuário ou `dangerouslySetInnerHTML`; incluir rota na lista exige aprovação do lead-seguranca. | Must | lead-frontend | 1 | T-HDR-02 | `pnpm build` mostra `○` para as 4 rotas; `curl -sI <url>/` traz CSP sem `nonce` e sem `unsafe-eval`; revisão: `rg -n "searchParams\|cookies\(\|dangerouslySetInnerHTML" "src/app/(marketing)" src/app/page.tsx src/app/offline` = 0 | CWE-79 |
| SR-FE-54 | A CSP não lista hosts de terceiros em `script-src`/`frame-src`/`connect-src`, nem `*`, `https:`, `http:` ou `data:` como fonte de script; a única exceção é `https://challenges.cloudflare.com` em `script-src` e `frame-src`, apenas nas rotas de `TURNSTILE_PATHS`, com o `api.js` do Turnstile carregado com o nonce. | Must | lead-frontend | 1 | T-HDR-03 | Teste unitário de `buildCsp()` (Turnstile só com a opção; nenhum token proibido); `curl -sI <url>/entrar` contém `frame-src https://challenges.cloudflare.com` e `curl -sI <url>/inicio` contém `frame-src 'none'` | CWE-829 |
| SR-FE-55 | `connect-src` é montado de `NEXT_PUBLIC_SUPABASE_URL` como `'self' https://<ref>.supabase.co wss://<ref>.supabase.co` (sem curinga); `buildCsp()` lança erro (build e proxy falham) se a URL tiver `*`, caminho/query, ou `http:` fora de loopback. | Must | lead-frontend | 1 | T-HDR-04 | Teste unitário (curinga, caminho e `http://x.supabase.co` lançam erro; loopback aceito); `curl -sI <url-de-producao>/inicio \| grep -o "connect-src[^;]*"` = `connect-src 'self' https://<ref>.supabase.co wss://<ref>.supabase.co` | CWE-200 |
| SR-FE-56 | Toda resposta HTML tem `frame-ancestors 'none'` (na CSP) e `X-Frame-Options: DENY`. | Must | lead-frontend | 1 | T-HDR-05 | `curl -sI` em `/`, `/inicio`, `/admin` e `/entrar`: ambos presentes; E2E: página de teste externa com `<iframe src="/perfil">` não renderiza | ASVS 4.0.3 V14.4.7; CWE-1021 |
| SR-FE-57 | O lottie-web é importado só como `lottie-web/build/player/lottie_light` (via `import()` sob demanda), nunca a build padrão/`lottie_svg`/`lottie` (que contêm `eval`); `lottie.useWebWorker(true)` não é usado; as animações em `public/brand/**` não têm expressões, camadas de texto, fontes nem imagens externas. | Must | lead-frontend | 2 | T-HDR-06 | `rg -n "from 'lottie-web'\|lottie-web['/]build/player/lottie(\.\|_svg\|_canvas\|_html)\|useWebWorker" src` = 0; script de checagem das JSONs (§8.5, mesma lógica da evidência `lottie-web-inspecao.txt`) sem expressões/fontes; E2E de jogo com Lottie sem violação de CSP | CWE-95 |
| SR-FE-58 | Toda resposta tem `Strict-Transport-Security: max-age=63072000; includeSubDomains` (sem `preload` até a decisão de domínio próprio na Onda 5) e a CSP de produção inclui `upgrade-insecure-requests`; `preload` só depois de confirmar HTTPS em todos os subdomínios do domínio próprio. | Must | lead-frontend | 1 | T-HDR-08 | `curl -sI <url>/ \| grep -i strict-transport` → valor acima; após O5 com domínio próprio, checar elegibilidade em hstspreload.org antes de qualquer `preload` | ASVS 4.0.3 V14.4.5; CWE-319 |
| SR-FE-59 | Toda resposta tem `X-Content-Type-Options: nosniff` e `Referrer-Policy: strict-origin-when-cross-origin`. | Must | lead-frontend | 1 | T-HDR-09 | `curl -sI` em `/`, `/inicio`, `/api/*` e `/sw.js`: ambos presentes | ASVS 4.0.3 V14.4.4, V14.4.6; CWE-200 |
| SR-FE-60 | Toda resposta tem `Permissions-Policy: camera=(), microphone=(), geolocation=(), accelerometer=(), gyroscope=(), magnetometer=(), payment=(), usb=(), serial=(), hid=(), midi=(), display-capture=(), screen-wake-lock=(), xr-spatial-tracking=(), browsing-topics=(), fullscreen=(self)` e o Chromium não registra aviso de feature desconhecida. | Must | lead-frontend | 1 | T-HDR-10 | `curl -sI <url>/ \| grep -i permissions-policy`; E2E Chromium: `document.featurePolicy.allowsFeature('camera') === false` e `('geolocation') === false`, console sem "Unrecognized feature" (PoC: ambos `false`, console limpo) | CWE-250 |
| SR-FE-61 | Nenhuma resposta com dado de usuário é cacheável no CDN: páginas dinâmicas saem com `Cache-Control: private, no-cache, no-store, max-age=0, must-revalidate`; Route Handlers com dado pessoal definem `Cache-Control: private, no-store`; `'use cache'`/`unstable_cache`/`fetch` com cache nunca guardam dado por usuário sob chave compartilhada; `s-maxage`/`public` só em rotas estáticas. | Must | lead-frontend | 1 | T-HDR-11 | `curl -sI -H "Cookie: <sessão de teste>"` em `/inicio`, `/ranking`, `/chat`, `/perfil` e `/api/*` → `private` + `no-store`; revisão: `rg -n "use cache\|unstable_cache\|s-maxage\|revalidate:" src` com justificativa por ocorrência | CWE-524 |
| SR-FE-62 | `/sw.js` responde com `Content-Type: application/javascript; charset=utf-8`, `Cache-Control: no-cache, no-store, must-revalidate` e CSP própria `default-src 'self'; script-src 'self'; connect-src 'self'`; é registrado só como `/sw.js` com escopo `/`, não usa `importScripts` de outra origem e só cacheia a página offline e assets estáticos (nunca HTML autenticado ou `/api/*`). | Must | lead-frontend | 1 | T-HDR-12 | `curl -sI <url>/sw.js` (valores acima; PoC ok); revisão de `public/sw.js` (`rg -n "importScripts\|caches.open\|cache.put" public/sw.js`); E2E: sair → modo offline → só aparece a página do mascote | CWE-524, CWE-829 |
| SR-FE-63 | Toda resposta tem `Cross-Origin-Opener-Policy: same-origin` e `Cross-Origin-Resource-Policy: same-origin`. | Should | lead-frontend | 1 | T-HDR-13 | `curl -sI` em `/` e `/inicio`; E2E: `window.open(<app>)` a partir de outra origem devolve `opener` nulo | CWE-1021 |
| SR-FE-64 | O rollout segue `CSP_MODE`: `report-only` só no Preview até o E2E dos fluxos principais passar sem violação (gate da Onda 4); a partir daí `enforce` em Preview e Production; Production nunca é lançada em Report-Only e uma volta temporária a Report-Only exige registro com prazo ≤ 7 dias. | Must | lead-frontend | 4 | T-HDR-14 | `curl -sI <url-de-producao>/inicio` no smoke da Onda 5 mostra `content-security-policy` (não `-report-only`); `vercel env ls` (dono) mostra `CSP_MODE` conforme a matriz | ASVS 4.0.3 V14.4.3 |
| SR-FE-65 | A suíte Playwright usa uma fixture automática que falha o teste em qualquer evento `securitypolicyviolation` ou erro de CSP no console, cobrindo landing, login (com Turnstile), jogo com Lottie e chat (Realtime conectando por `wss`), em Chromium e WebKit; um teste negativo prova que a fixture detecta uma injeção. | Must | lead-frontend | 1 | T-HDR-01, T-HDR-14 | `pnpm test:e2e` verde; o teste negativo (`page.addScriptTag({ content: '...' })` numa rota dinâmica) gera violação e é marcado `test.fail()` esperado | CWE-79 |
| SR-FE-66 | Nenhuma resposta tem `X-Powered-By`; `productionBrowserSourceMaps` fica `false`; o job `client-bundle` (SR-IN-41) passa. | Must | lead-frontend | 1 | T-HDR-15 | `curl -sI <url>/ \| grep -ci x-powered-by` = 0; revisão do `next.config.ts`; `curl -s -o /dev/null -w "%{http_code}" <url>/_next/static/chunks/<chunk>.js.map` = 404 | CWE-200 |
| SR-FE-67 | Rotas que recebem nonce não usam PPR/`cacheComponents` nem cache de HTML no CDN; o HTML com nonce nunca é reaproveitado entre requisições. | Must | lead-frontend | 1 | T-HDR-11, T-HDR-16 | Revisão do `next.config.ts` (sem PPR/`cacheComponents` para essas rotas); `curl -sI` 2× em `/inicio`: nonces diferentes e `Cache-Control` com `private` + `no-store`; em preview, `x-vercel-cache` nunca `HIT` nessas rotas | CWE-330 |
| SR-FE-68 | Se `/api/csp-report` for adotado: aceita só POST com `application/csp-report` ou `application/reports+json` (senão 415), corpo ≤ 8 KiB (senão 413), descarta acima de 30 relatórios/min por instância, registra só diretiva, `blocked-uri` e caminho do documento (sem query string, IP, cookies ou User-Agent) e só existe com `CSP_MODE=report-only`. | Should | lead-frontend | 1 | T-HDR-17 | `curl -X POST` com `text/plain` → 415; corpo de 9000 bytes → 413; relatório válido → 204 e log sem query string (PoC: `poc-cabecalhos-B.txt` §3) | CWE-117, CWE-400 |
| SR-FE-69 | Os relaxamentos de desenvolvimento (`'unsafe-eval'`, `ws:` do HMR, Supabase `http://127.0.0.1`) só entram com `NODE_ENV=development`; o build de produção nunca contém `'unsafe-eval'`. | Must | lead-frontend | 1 | T-HDR-06 | Teste unitário: `buildCsp({ isDev: false, … })` sem `unsafe-eval`; `curl -sI <url>/inicio \| grep -c unsafe-eval` = 0 em Preview/Production; E2E: sonda `new Function` falha com `EvalError` (PoC: bloqueado em Chromium e WebKit) | CWE-95 |

### 7.3 Infra (SR-IN)

| ID | Requisito (afirmação verificável) | Prior. (Must/Should) | Dono | Onda | Ameaças | Como verificar | Ref. |
|---|---|---|---|---|---|---|---|
| SR-IN-01 | Projeto Supabase de produção: Site URL = URL de produção; Redirect URLs só exatas de produção (ex.: `https://<dominio>/auth/callback`), sem `*`/`**`; curingas de preview só no projeto de staging. | Must | lead-infra | 5 | T-AUT-07, T-AUT-08 | Evidência do painel (Auth › URL Configuration) ou `GET` da config do Auth via Management API salva sem segredos: lista sem `*`; teste: recuperação com `redirectTo` de preview em produção → Auth usa a Site URL | CWE-601; ASVS V10 |
| SR-IN-02 | Auth de produção e staging: confirmação de e-mail ligada, `secure_password_change` ligado, dupla confirmação na troca de e-mail, senha mínima 8 (ou §10 D-03), login anônimo desligado, intervalo mínimo de 60 s entre e-mails por usuário, limites por IP no padrão ou menores (sign-in/sign-up 30/5 min). | Must | lead-infra | 5 | T-AUT-01, T-AUT-02, T-AUT-09, T-AUT-11 | Evidência da config do Auth (painel ou Management API) conferida item a item; local: `supabase/config.toml` com os mesmos valores (já presentes, exceto `max_frequency` local de 1 s) | CWE-307; CWE-521; ASVS V6 |
| SR-IN-03 | Os projetos usam chaves de assinatura JWT assimétricas (ES256) para `getClaims()` verificar localmente; o segredo HS256 legado é revogado depois de desligar as chaves legadas (sequência em SR-IN-51 e §9.9). | Must | lead-infra | 5 | T-AUT-05 | `curl -s https://<ref>.supabase.co/auth/v1/.well-known/jwks.json` retorna chave `kty: EC`, `alg: ES256`; painel JWT Signing Keys sem chave HS256 "em uso" | CWE-347; ASVS V9 |
| SR-IN-04 | SMTP próprio configurado no Auth antes de abrir o cadastro a alunos (SPF/DKIM publicados), com limite de e-mails/h ajustado ao provedor. | Must | lead-infra | 5 | T-AUT-11 | Smoke de produção: cadastro com e-mail de teste externo recebe a confirmação; registros SPF/DKIM resolvem (`nslookup -type=TXT`) | ASVS V6 |
| SR-IN-05 | CAPTCHA do Auth habilitado (Cloudflare Turnstile) em produção e staging, com a chave secreta só no painel do Supabase e a site key na env pública. | Must | lead-infra | 5 | T-AUT-01 | `curl` direto em `/auth/v1/signup` sem `captcha_token` → erro de captcha; evidência da seção de CAPTCHA/proteção contra bots nas configurações do Auth (sem a chave secreta) | CWE-799; OWASP API6:2023 |
| SR-IN-06 | MFA TOTP habilitado nos projetos; o 1º admin é promovido por script SQL do runbook (Onda 5) que também grava a linha correspondente em `audit_log`, e cadastra o TOTP antes de usar `/admin`. | Must | lead-infra | 5 | T-ADM-04, T-ADM-06 | Runbook revisado; consulta em produção: `select count(*) from public.profiles where role = 'admin'` = 1 e `select count(*) from auth.mfa_factors where status = 'verified'` ≥ 1 para esse usuário | CWE-308; ASVS V6 |
| SR-IN-07 | `supabase/seed.sql` nunca é aplicado em produção; staging/preview só têm dados sintéticos (nunca cópia de produção). | Must | lead-infra | 5 | T-ADM-06, T-LGPD-11 | Consulta em produção: `select count(*) from auth.users where email like '%@bitenglish.test'` = 0; runbook proíbe `db reset --linked` e restauração de dump de prod em staging | CWE-1188; LGPD art. 46 |
| SR-IN-08 | Retenção dos registros do Auth definida conforme §10 D-10/D-15 (proposta: `auth.audit_log_entries` por 180 dias, com job de expurgo do lead-dados após confirmar a permissão no projeto) e documentada no runbook. | Should | lead-infra | 5 | T-LGPD-10 | Consulta em produção: `select min(created_at) from auth.audit_log_entries` ≥ `now() - interval '181 days'`; runbook com o prazo | LGPD art. 16; CWE-532 |
| SR-IN-09 | Backups lógicos expiram em até 35 dias (proposta) e o procedimento de restauração reaplica as exclusões registradas em `private.deleted_accounts` após a data do dump. | Should | lead-infra | 5 | T-LGPD-07 | Teste de restauração (O5-IN-02) inclui a reaplicação: conta excluída depois do dump não existe após restaurar; política de expiração visível no destino do backup | LGPD art. 16, art. 18 |
| SR-IN-10 | `docs/infra/runbook.md` tem procedimento de incidente com dados pessoais: conter, avaliar risco, comunicar ANPD e titulares em 3 dias úteis (6 se agente de pequeno porte), registrar todo incidente por 5 anos, contatos e modelos. | Must | lead-infra | 5 | T-LGPD-08 | Revisão do runbook com o checklist de `lgpd.md` §8 | LGPD art. 48; Res. CD/ANPD 15/2024 |
| SR-IN-11 | Antes de ligar `AI_TUTOR_ENABLED`: workspace dedicado na Anthropic (não o padrão) com limite de gasto mensal e alerta, chave criada nesse workspace e definida só em Production. | Must | lead-infra | 5 | T-IA-02, T-IA-05 | Evidência do console (Workspaces › Spend limits) sem segredos; env da Vercel: `ANTHROPIC_API_KEY` ausente em Preview/Development | CWE-770; OWASP API4:2023 |
| SR-IN-12 | `CRON_SECRET` gerado com ≥ 32 caracteres aleatórios e definido só no ambiente Production da Vercel (matriz de env em 6.10 e SR-IN-49; rotação em §9.9 e SR-IN-50). | Must | lead-infra | 5 | T-PUSH-01, T-PUSH-02 | Evidência do painel de env da Vercel (nome, ambientes, sem valor); chamada à rota sem o cabeçalho em produção → 401 | CWE-521; CWE-798 |
| SR-IN-30 | O `pnpm-workspace.yaml` define: `allowBuilds` só com pacotes revisados (cada um com comentário do motivo), `strictDepBuilds: true`, `dangerouslyAllowAllBuilds: false`, `minimumReleaseAge: 1440` (explícito), `blockExoticSubdeps: true`, `trustPolicy: no-downgrade` e `engineStrict: true`; exceção urgente de idade só por `minimumReleaseAgeExclude` com versão exata. | Must | lead-infra | 1 | T-SC-01, T-SC-03 | `cat pnpm-workspace.yaml` com os valores; `pnpm install --frozen-lockfile` sem aviso de build ignorado e sem `ERR_PNPM_MINIMUM_RELEASE_AGE_VIOLATION` (PoC: `pnpm-supply-chain.txt`) | ASVS 4.0.3 V14.2; CWE-1357 |
| SR-IN-31 | CI e Vercel instalam com `pnpm install --frozen-lockfile`; `pnpm-lock.yaml` é versionado; nenhuma dependência direta vem de URL, git, `file:` ou tarball. | Must | lead-infra | 1 | T-SC-01 | `rg -n "frozen-lockfile" .github/workflows` em todo job que instala; Install Command da Vercel revisado; `rg -n "\"(git\+\|https?:\|github:\|file:)" package.json` = 0 | CWE-494 |
| SR-IN-32 | Toda dependência nova traz no PR a checklist: mantenedores e idade do pacote, downloads, último release, scripts de instalação, nome parecido com pacote popular, licença; `pnpm audit signatures` passa no CI. | Should | lead-infra | 1 | T-SC-01 | Revisão do PR que altera `package.json`; job `dependencies` com o passo `pnpm audit signatures` verde (PoC: 86 pacotes com assinatura verificada) | CWE-1357 |
| SR-IN-33 | O workflow `security.yml` (§9) roda em `pull_request`, `push` na `main` e semanalmente: `pnpm audit --prod --audit-level high` e OSV-Scanner sobre `pnpm-lock.yaml` falham o CI com vulnerabilidade alta/crítica de produção. | Must | lead-infra | 1 | T-SC-02 | Job `dependencies` verde no PR; teste negativo num branch descartável com versão sabidamente vulnerável → job vermelho | ASVS 4.0.3 V14.2.1; CWE-1395 |
| SR-IN-34 | SLA de correção a partir do alerta: CRÍTICA explorável 48 h (com deploy), ALTA 7 dias, MÉDIA 30 dias, BAIXA 90 dias, só-dev no ciclo mensal; exceção só via `audit.ignore` (pnpm) ou `osv-scanner.toml` com GHSA, motivo, classificação (`NAO_ALCANCAVEL`/`SEM_CORRECAO`) e validade ≤ 30 dias. | Must | lead-infra | 1 | T-SC-02, T-SC-10 | Revisão mensal: cada entrada de `audit.ignore`/`[[IgnoredVulns]]` tem comentário e `ignoreUntil` ≤ 30 dias; data do alerta × data do merge dentro do SLA | CWE-1395 |
| SR-IN-35 | `.github/dependabot.yml` cobre `npm` e `github-actions`, semanal, agrupado, com `cooldown` (`default-days: 7`, `semver-major-days: 14` no npm); Dependabot alerts e security updates ligados no repositório. | Must | lead-infra | 1 | T-SC-02, T-SC-03 | zizmor `--persona=auditor` sem `dependabot-cooldown` (o arquivo atual tem 2 achados médios; o proposto, 0); print de Settings › Code security | CWE-1104 |
| SR-IN-36 | Job `secrets`: gitleaks oficial (imagem fixada por digest, sem `gitleaks-action`) em todo o histórico (`fetch-depth: 0`) e na árvore, com `.gitleaks.toml` do lead-seguranca (regras `sb_secret_`, JWT `service_role`, `VAPID_PRIVATE_KEY`, `CRON_SECRET`; allowlist só de `.env.example` e valores com "example"); vazamento falha o CI. | Must | lead-infra | 1 | T-SC-04 | Job verde; teste negativo em repositório descartável: 5 achados no commit com segredo e saída 1 (evidência `gitleaks-teste.txt`) | ASVS 4.0.3 V6.4.1; CWE-798 |
| SR-IN-37 | `.gitignore` ignora `.env*` (exceto `.env.example`), `.vercel/` e `supabase/.temp`/`.branches`; nenhum `.env*` além do exemplo é versionado; `.env.example` só tem valores com "EXAMPLE"/"example". | Must | lead-infra | 0 | T-SC-04 | `git ls-files \| rg "(^\|/)\.env"` = só `.env.example`; `git check-ignore .env.local` retorna o caminho | CWE-538 |
| SR-IN-38 | Toda action de terceiro é fixada por SHA de commit completo (resolvido com `git ls-remote`, tag em comentário) e toda imagem Docker usada no CI por digest `@sha256:` (tag em comentário). | Must | lead-infra | 1 | T-SC-05 | `rg -n "uses: " .github/workflows \| rg -v "@[0-9a-f]{40} # v"` = 0; `rg -n "docker run" -A2 .github/workflows \| rg -c "@sha256:"` = nº de imagens; zizmor sem `unpinned-uses`/`unpinned-images` | CWE-494, CWE-829 |
| SR-IN-39 | Todo workflow tem `permissions: contents: read` no topo e por job (escrita só onde justificado), `concurrency`, `timeout-minutes`, `actions/checkout` com `persist-credentials: false`, nenhum `pull_request_target`/`workflow_run` executando código de PR, nenhuma expressão `${{ github.event.* }}`/`${{ inputs.* }}` dentro de `run:` e nenhum `secrets.*` nos jobs de scan. | Must | lead-infra | 1 | T-SC-06 | `docker run … zizmor --offline --persona=auditor .github/` = 0 achados e actionlint = 0 erros (evidências `zizmor.txt` e `actionlint.txt`) | CWE-77, CWE-269 |
| SR-IN-40 | Job `workflows` roda actionlint (com shellcheck) e zizmor offline, por digest, em todo PR. | Must | lead-infra | 1 | T-SC-05, T-SC-06 | Job verde; PR de teste com `uses: actions/checkout@v7` (sem SHA) deixa o job vermelho | CWE-1104 |
| SR-IN-41 | Job `client-bundle`: `pnpm build` com valores sentinela (contendo "EXAMPLE") nas variáveis de servidor e varredura de `.next/static` por sentinelas, `sb_secret_`, `sk-ant-`, PEM privada e JWT com `role=service_role`; qualquer ocorrência falha o CI; nome de variável de servidor no bundle gera aviso. | Must | lead-infra | 1 | T-SC-07, T-AUT-15 | Job verde; controle negativo com arquivo plantado → 4 erros e saída 1 (evidência `check-client-bundle.txt`) | ASVS 4.0.3 V14.3.2; CWE-200 |
| SR-IN-42 | Job `sast`: Semgrep OSS 1.183.0 (imagem por digest) com `p/typescript`, `p/react`, `p/nextjs`, `p/javascript` e `p/secrets`, `--metrics=off`, `--error`, sem `semgrep ci`/login (o código não sai do runner); todo `nosemgrep` tem justificativa no mesmo comentário. | Must | lead-infra | 1 | T-SC-08 | Job verde; `rg -n "nosemgrep" src` com motivo em cada linha; comando validado na PoC (`semgrep-poc.txt`: 110 regras, 0 achados) | CWE-1006 |
| SR-IN-43 | Job `db-security`: `supabase start` (sem serviços desnecessários), `supabase test db` (inclui o gate pgTAP `000_security_gate.test.sql` do SR-DA-54: tabela sem RLS, view sem `security_invoker`, `SECURITY DEFINER` sem `search_path`, função executável por `anon` fora da allowlist) e `supabase db advisors --local --type security --fail-on error`; falha bloqueia o merge. | Must | lead-infra | 1 | T-SC-09, T-RLS-01, T-RLS-13 | Job verde; branch de teste com migration `create table public.x(id int)` sem RLS → job vermelho; consultas do gate validadas em Postgres 17 (`db-gate-sql.txt`) | ASVS 4.0.3 V4.1.3; CWE-284 |
| SR-IN-44 | A `main` só recebe mudança por PR com os checks `CI` e `Security` verdes: por ruleset/branch protection se o plano permitir; se o repo for privado no Free (sem proteção de branch), o runbook registra a compensação (merge só pelo dono após checks verdes, sem push direto, auditoria mensal de `git log --first-parent main`). | Must | lead-infra | 5 | T-SC-10 | Print do ruleset com checks obrigatórios; ou, sem o recurso, auditoria mensal: todo commit da `main` veio de PR com checks verdes (`gh pr list --state merged --json mergeCommit,statusCheckRollup`) | CWE-284 |
| SR-IN-45 | Configuração por visibilidade do repositório. Público: secret scanning e push protection do repositório ligados, private vulnerability reporting, aprovação obrigatória de workflows de forks. Privado: Dependabot alerts ligados e hook local opcional (`gitleaks git --staged` via Docker) documentado no README. | Must | lead-infra | 5 | T-SC-04, T-PLT-14 | Checklist de Settings revisado no O5 com prints; para privado, README com o hook | CWE-798 |
| SR-IN-46 | GitHub, Vercel, Supabase, Anthropic, provedor de e-mail do dono (recuperação de todas as contas) e registrador de domínio usam 2FA por TOTP ou passkey (sem SMS); códigos de recuperação ficam no gerenciador de senhas; senhas únicas. | Must | lead-infra | 0 | T-PLT-01 | Checklist do dono com print das páginas de segurança de cada conta (sem códigos visíveis), revisado no O5 | CWE-308 |
| SR-IN-47 | Existem 2 projetos Supabase Free: produção e staging; Preview e Development da Vercel apontam só para staging (URL, publishable e secret de staging); as chaves de produção existem só no ambiente Production. | Must | lead-infra | 5 | T-PLT-02 | `vercel env ls` (feito pelo dono; só nomes e ambientes) confere com a matriz de env de 6.10; E2E em preview cria usuário que aparece só no staging | CWE-200 |
| SR-IN-48 | Deployment Protection do projeto Vercel = Standard Protection com Vercel Authentication (previews e URLs de deploy protegidos, domínio de produção público); nenhum shareable link permanente. | Must | lead-infra | 5 | T-PLT-02 | Print de Settings › Deployment Protection; acessar a URL de um preview numa janela anônima pede login da Vercel | CWE-284 |
| SR-IN-49 | Na Vercel, `SUPABASE_SECRET_KEY`, `CRON_SECRET`, `VAPID_PRIVATE_KEY` e `ANTHROPIC_API_KEY` são do tipo **Secret**, nunca têm prefixo `NEXT_PUBLIC_`, valores de Production são diferentes dos de Preview/Development, e `CRON_SECRET`/`ANTHROPIC_API_KEY` existem só em Production. | Must | lead-infra | 5 | T-PLT-03 | `vercel env ls` (dono) mostra tipo e ambientes conforme a matriz; a validação de env do lead-infra recusa `sb_secret_`/`sk-ant-` em `NEXT_PUBLIC_*` (teste existente) | CWE-200 |
| SR-IN-50 | O runbook tem rotação por segredo (secret key do Supabase, VAPID, `CRON_SECRET`, `ANTHROPIC_API_KEY`, senha do banco, chave JWT), conforme §9.9, ensaiada 1× em staging antes do lançamento; segredo encontrado em commit, log ou print é rotacionado no mesmo dia (reescrever histórico não basta). | Must | lead-infra | 5 | T-PLT-04, T-SC-04 | Seção do runbook revisada; registro do ensaio em staging (data, segredo, tempo, verificação) | ASVS 4.0.3 V6.4.1; CWE-324 |
| SR-IN-51 | Produção e staging usam só chaves `sb_publishable_`/`sb_secret_` (uma secret key por componente: Vercel, backup); as chaves legadas `anon`/`service_role` estão desligadas; a migração para chaves de assinatura assimétricas segue standby → rotate → revogar o segredo HS256 após ≥ 1 h 15 min (sequência do SR-IN-03). | Must | lead-infra | 5 | T-PLT-05 | Print de Settings › API Keys (legadas desligadas) e JWT Signing Keys (legado revogado); `curl` com a chave `anon` legada em `/rest/v1/` → 401 (feito pelo dono) | CWE-324 |
| SR-IN-52 | No projeto em nuvem: Data API expõe só o schema `public`; "Automatically expose new tables" desligado (se as migrations concedem permissões explícitas); `max_rows` ≤ 1000; `pg_graphql` removido se o app não usa GraphQL. | Must | lead-infra | 5 | T-PLT-06 | Print das configurações da Data API; `select extname from pg_extension where extname = 'pg_graphql'` = 0 linhas; `curl` em `/graphql/v1` com a publishable → erro/404 | CWE-200, CWE-770 |
| SR-IN-53 | No projeto em nuvem (produção e staging), Realtime está com "Allow public access" desligado e o chat continua funcionando nessa configuração: Postgres Changes de `messages` autorizado pela RLS (SR-DA-36, SR-DA-51); Broadcast/Presence, se adotados, só em canais `private: true` com policies em `realtime.messages`. Se o desligamento exigir canal `private: true` também para o Postgres Changes, a policy de SELECT em `realtime.messages` por tópico de sala segue a mesma regra de participação do SR-DA-36. | Must | lead-infra | 5 | T-PLT-07 | Print das Realtime Settings; E2E em staging com a opção desligada: chat entre 2 contas entrega a mensagem, e assinatura sem sessão ou de sala alheia não recebe nada | CWE-284 |
| SR-IN-54 | A senha do Postgres tem ≥ 32 caracteres aleatórios, fica só no gerenciador de senhas e não está em nenhuma env da Vercel; SSL obrigatório nas conexões ao banco se disponível no Free; se restrição de rede não existir no Free, a ausência fica registrada no runbook como risco aceito. | Must | lead-infra | 5 | T-PLT-08 | Revisão das envs (nenhuma `DATABASE_URL`/`POSTGRES_*`); print de Database Settings › SSL; conexão com `sslmode=disable` recusada (feito pelo dono) | CWE-521, CWE-319 |
| SR-IN-55 | Backup semanal: `supabase db dump` (roles, schema e dados), cifrado (ex.: `age`) antes de sair da máquina, guardado fora do Supabase com retenção ≤ 35 dias (SR-IN-09); restauração testada no O5 e depois a cada trimestre no Supabase local. | Must | lead-infra | 5 | T-PLT-09 | Runbook com comandos; log da última restauração (data, tamanho, contagem de linhas por tabela conferida) | ASVS 4.0.3 V8.1.6 |
| SR-IN-56 | O runbook tem: alertas/checagem semanal de uso (Vercel e Supabase) com upgrade ao atingir 80 % de qualquer limite; procedimento para projeto pausado por inatividade; playbook de flood L7 (Attack Challenge Mode/regra do WAF da Vercel). | Should | lead-infra | 5 | T-PLT-10 | Seção do runbook revisada; registro mensal de uso | CWE-400 |
| SR-IN-57 | Nenhum código ou script imprime `process.env`, tokens ou cabeçalho `Authorization`; segredos têm ≥ 32 caracteres (redação automática no log de build da Vercel); logs da Vercel/Supabase não são exportados nem compartilhados sem anonimizar. | Must | lead-infra | 1 | T-PLT-03, T-PLT-11 | `rg -n "console\.(log\|info\|warn\|error)\(.*process\.env" src scripts` = 0; amostra de logs após o E2E da Onda 4 sem e-mail/token | CWE-532 |
| SR-IN-58 | Na Anthropic, além do workspace dedicado com limite (SR-IN-11), a organização tem limite de gasto próprio no Billing (valor baixo decidido pelo usuário) e 2FA; a chave existe só em Production e é rotacionada se `AI_TUTOR_ENABLED` voltar a `false` por incidente. | Must | lead-infra | 5 | T-PLT-12 | Print de Billing › Spend limits e do workspace; `vercel env ls` (dono) | CWE-770 |
| SR-IN-59 | `vercel.json` tem `"regions": ["gru1"]` e os projetos Supabase (prod e staging) estão em São Paulo. | Should | lead-infra | 0 | T-PLT-13 | `cat vercel.json` (já presente); print da região no painel do Supabase | LGPD art. 33 |
| SR-IN-60 | No MVP não há token de plataforma de longa duração (token da Vercel, PAT do Supabase, URL do banco) em GitHub Secrets: deploy pela integração Git da Vercel e migrations de produção aplicadas pelo dono via CLI com login interativo; automação futura exige token com escopo mínimo e expiração. | Must | lead-infra | 5 | T-PLT-01 | `gh secret list` (dono) vazio ou cada item justificado no runbook | CWE-798 |
| SR-IN-61 | Settings › Actions do repositório: permissões padrão do `GITHUB_TOKEN` = "Read repository contents", "Allow GitHub Actions to create and approve pull requests" desligado e, se público, aprovação obrigatória para workflows de forks. | Must | lead-infra | 5 | T-SC-06, T-PLT-14 | Print de Settings › Actions › General | CWE-269 |
| SR-IN-62 | `CODEOWNERS` atribui ao dono revisão de `.github/**`, `next.config.*`, `src/proxy.ts`, `src/lib/security/**`, `pnpm-workspace.yaml`, `supabase/migrations/**` e configs de scanner (vale com proteção de branch). | Should | lead-infra | 5 | T-SC-10 | `cat .github/CODEOWNERS`; PR de teste alterando `src/proxy.ts` pede revisão do dono | CWE-284 |
| SR-IN-63 | Um SBOM CycloneDX das dependências de produção é gerado com o recurso nativo do pnpm (`pnpm sbom --sbom-format cyclonedx --sbom-type application --lockfile-only --prod --out sbom.cdx.json`) no gate da Onda 4 e a cada deploy de produção, e guardado junto do registro de deploy do runbook, para responder a um advisory novo ("qual versão está em produção?") sem reconstruir o build. | Should | lead-infra | 4 | T-SC-02 | Comando executado com o lockfile do projeto gera CycloneDX 1.7 válido com os componentes de produção (validado pelo lead-seguranca em 2026-10-29: 93 componentes); runbook com o local e a data do último SBOM | CWE-1104 |

### 7.4 Rastreabilidade dos critérios obrigatórios

| # | Critério do techlead | Requisitos que atendem | Verificação-chave |
|---|---|---|---|
| 1 | Chave pública (publishable) exposta por design → RLS em 100 % das tabelas, com verificação automática | SR-DA-01, SR-DA-02, SR-DA-03, SR-DA-54, SR-IN-43 | Consulta de tabelas sem RLS = 0 linhas, no CI |
| 2 | Chave secreta nunca vai ao cliente | SR-FE-01, SR-FE-02, SR-FE-03, SR-IN-41, SR-IN-49 | `rg` de variáveis + módulo `server-only` + varredura de `.next/static` (job `client-bundle`, SR-IN-41, §9) |
| 3 | Rota de cron exige segredo (Bearer, tempo constante, 401) | SR-FE-19, SR-IN-12 | `curl` sem/errado → 401; `timingSafeEqual` |
| 4 | DM entre bloqueados impossível em qualquer direção, no banco | SR-DA-35, SR-DA-34, SR-DA-29 | pgTAP `chat_blocks`: A→B e B→A → `blocked` |
| 5 | Admin verificado no banco e no servidor | SR-DA-16, SR-DA-17, SR-FE-06, SR-FE-07, SR-FE-08 | pgTAP `admin_*` como aluno → `forbidden`; E2E `/admin` → 404; POST direto de action → erro |
| 6 | LGPD com mapa de dados e retenção alinhados ao PLANO §12 (chat 180 d, sessões de jogo 90 d) | SR-DA-49, SR-DA-50, SR-DA-58, SR-FE-18 | `lgpd.md` §2–§5; teste do job de retenção; E2E de exclusão |

## 8. Cabeçalhos recomendados para Next.js

### 8.1 Versões e documentação de referência

| Pacote | Versão estável (`npm view`, 2026-10-29) | Publicada em |
|---|---|---|
| `next` | 16.4.3 | 2026-10-23 |
| `react` / `react-dom` | 19.3.1 | 2026-10-14 |
| `@supabase/ssr` | 0.12.7 (peer `@supabase/supabase-js ^2.114.0`) | 2026-09-08 |
| `@supabase/supabase-js` | 2.118.0 | 2026-10-15 |
| `lottie-web` | 5.13.0 | 2025-05-21 |
| `web-push` | 3.6.7 | 2024-01-16 |

O que a documentação **do Next 16.4.3** (empacotada em `node_modules/next/dist/docs/`, lida em 2026-10-29) estabelece e foi confirmado na PoC:

- O arquivo de middleware agora se chama **`proxy.ts`** (função `proxy`); `middleware.ts` está depreciado desde a v16. O proxy roda em Node.js por padrão e não aceita `runtime`.
- Nonce exige **renderização dinâmica**: páginas estáticas são geradas no build, sem requisição, então não recebem nonce; com nonce, otimização estática e ISR ficam desligadas, o HTML não vai para o CDN e **PPR é incompatível**.
- O Next extrai o nonce do cabeçalho **da requisição** `content-security-policy` **ou** `content-security-policy-report-only` (código: `next/dist/server/route-modules/app-page/parse-request-headers.js`) e aplica o nonce a scripts do framework, bundles da página, inline gerados pelo Next e `<Script nonce>`. Na PoC, 11/11 scripts saíram com o nonce, inclusive em Report-Only.
- Em desenvolvimento o React precisa de `'unsafe-eval'` (stacks de erro); em produção nem React nem Next usam `eval`.
- **SRI** (`experimental.sri`) é experimental, só App Router, e não cobre scripts gerados dinamicamente. A landing estática da PoC tem 3 `<script>` inline sem `src`, que `script-src 'self'` bloquearia. Por isso o SRI não foi adotado (reavaliar como Should na Onda 4).
- Páginas dinâmicas saem com `Cache-Control: private, no-cache, no-store, max-age=0, must-revalidate` (confirmado na PoC); páginas estáticas com `s-maxage`.

Do `@supabase/ssr` (doc de Next.js do Supabase): no Next 16 a sessão é renovada em `proxy.ts`; o `setAll(cookies, headers)` recebe também `Cache-Control`/`Expires`/`Pragma` para impedir cache; a resposta devolvida tem de ser a última que o `setAll` montou (ou receber os cookies copiados); autorização no servidor usa `getClaims()`.

### 8.2 Estratégia: páginas estáticas × dinâmicas

| Grupo | Rotas | Renderização | CSP | Risco residual e justificativa |
|---|---|---|---|---|
| Estáticas (SSG/CDN) | `/`, `/termos`, `/privacidade`, `/offline` (`STATIC_PATHS`) | `○` no build, servidas do CDN (ADR-005, LCP < 2,0 s) | Sem nonce, via `next.config` `headers()`: `script-src 'self' 'unsafe-inline'` (sem `'unsafe-eval'`), demais diretivas iguais | **Baixo.** O SSG do Next emite `<script>` inline sem nonce (3 na landing da PoC); hashes exigiriam recalcular a CSP depois de cada build, o que `headers()` não faz. Sem conteúdo de usuário nessas páginas não há vetor de injeção (SR-FE-53). Na PoC, um `onerror` injetado de propósito numa página estática executou, e por isso a lista fica fechada |
| Dinâmicas (app, auth, admin, chat) | Todo o resto, inclusive `/entrar`, `/cadastrar`, `/admin/**` | Por requisição (o proxy e `getClaims()` já tornam a resposta dinâmica) | Nonce de 128 bits + `'strict-dynamic'` via `src/proxy.ts`; Turnstile só em `TURNSTILE_PATHS` | **Baixo.** É onde aparece conteúdo de terceiros (chat, nomes). Na PoC o `onerror` e o `<script>` injetados foram bloqueados no Chromium e no WebKit, e a sonda `new Function` falhou com `EvalError` |

`style-src 'self' 'unsafe-inline'` é **necessário** e é um risco aceito: o React serializa a prop `style` como atributo no HTML do servidor, e um nonce não autoriza atributos. Radix e o `react-remove-scroll` também injetam `<style>` em runtime sem nonce. Injeção de CSS exige injeção de HTML, já coberta pelo React e por `script-src`, e o token de sessão não fica em atributo do DOM. Residual: **Baixo**. Should (Onda 4): testar `style-src 'self' 'nonce-…'` + `style-src-attr 'unsafe-inline'`.

### 8.3 Cabeçalhos recomendados

| Cabeçalho | Valor | Motivo | Onde configurar | O que pode quebrar |
|---|---|---|---|---|
| `Content-Security-Policy` (dinâmicas) | ver 8.4 (com nonce) | Bloqueia XSS, exfiltração e clickjacking (T-HDR-01..07) | `src/proxy.ts` (resposta **e** cabeçalho da requisição) | Script sem nonce (de terceiro ou `<script>` manual) é bloqueado; `eval` de biblioteca; host novo de `connect-src` |
| `Content-Security-Policy` (estáticas) | ver 8.4 (sem nonce) | Mesmas proteções, exceto inline | `next.config.ts` `headers()` só para `STATIC_PATHS` | Página estática que passe a ser dinâmica fica com CSP sem nonce (funciona, mas com `'unsafe-inline'`): manter a lista sincronizada com `docs/frontend/rotas.md` |
| `Content-Security-Policy-Report-Only` | igual + `report-uri /api/csp-report` | Rollout sem quebrar (SR-FE-64) | `CSP_MODE=report-only` (proxy em runtime; `next.config` no build) | Nada bloqueia; não usar em produção |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains` | Impede downgrade para HTTP (T-HDR-08) | `next.config.ts` (todas as rotas) | `includeSubDomains` afeta subdomínios do domínio próprio sem HTTPS. **`preload` só depois da Onda 5:** a submissão é feita para o domínio base (o `*.vercel.app` já é pré-carregado pela Vercel), vale para todos os subdomínios e sair da lista leva meses |
| `X-Content-Type-Options` | `nosniff` | Sem MIME sniffing (T-HDR-09) | `next.config.ts` | Arquivo servido com `Content-Type` errado deixa de carregar |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Não vaza `?code=`/tokens no `Referer` (T-HDR-09) | `next.config.ts` | Nada relevante |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=(), accelerometer=(), gyroscope=(), magnetometer=(), payment=(), usb=(), serial=(), hid=(), midi=(), display-capture=(), screen-wake-lock=(), xr-spatial-tracking=(), browsing-topics=(), fullscreen=(self)` | O app não usa câmera, microfone nem geolocalização (T-HDR-10). Só features reconhecidas pelo Chromium (console limpo na PoC). Notificações push não são controladas por este cabeçalho | `next.config.ts` | Se um jogo quiser vibração/sensores ou tela cheia de outra origem, ajustar aqui |
| `X-Frame-Options` + `frame-ancestors` | `DENY` + `'none'` | Clickjacking (T-HDR-05) | `next.config.ts` + CSP | O app não pode ser embutido (inclusive em preview de redes sociais via iframe) |
| `Cross-Origin-Opener-Policy` | `same-origin` | Isola a janela (T-HDR-13) | `next.config.ts` | Login por popup OAuth (não usado: só e-mail/senha) |
| `Cross-Origin-Resource-Policy` | `same-origin` | Outros sites não embutem os recursos | `next.config.ts` | Outro site que use as imagens do app por `<img>` (crawlers de OG não são afetados) |
| `X-Powered-By` | removido (`poweredByHeader: false`) | Não revela a stack (T-HDR-15) | `next.config.ts` (já feito pelo lead-infra) | Nada |
| `Cache-Control` (páginas autenticadas) | `private, no-cache, no-store, max-age=0, must-revalidate` (padrão do Next para dinâmicas; o `setAll` do Supabase reforça) | Nenhum dado de usuário no CDN (T-HDR-11) | Automático; Route Handlers com dado pessoal: `private, no-store` explícito | `export const revalidate`/`'use cache'` numa rota autenticada pode mudar isso: revisão obrigatória |
| `Cache-Control` + `Content-Type` + CSP do `/sw.js` | `no-cache, no-store, must-revalidate`; `application/javascript; charset=utf-8`; `default-src 'self'; script-src 'self'; connect-src 'self'` | Atualização rápida do SW e CSP do worker (T-HDR-12) | `next.config.ts` (`source: '/sw.js'`) | SW que precise de outra origem (não deve) |

### 8.4 CSP diretiva a diretiva

Produção, rota dinâmica (valor real gerado na PoC):

```text
default-src 'self'; script-src 'self' 'nonce-<128 bits>' 'strict-dynamic'; style-src 'self' 'unsafe-inline';
img-src 'self' data: blob:; font-src 'self'; connect-src 'self' https://<ref>.supabase.co wss://<ref>.supabase.co;
media-src 'none'; worker-src 'self'; manifest-src 'self'; frame-src 'none'; object-src 'none'; base-uri 'none';
form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests
```

Produção, rota estática: igual, com `script-src 'self' 'unsafe-inline'`. Desenvolvimento (`next dev`): acrescenta `'unsafe-eval'` em `script-src` e `ws://localhost:<porta>` em `connect-src`, aceita o Supabase local em `http://`/`ws://127.0.0.1:54321` e omite `upgrade-insecure-requests`. Validado com `next dev` na PoC: landing, Lottie e service worker sem violação no Chromium e no WebKit.

| Recurso do app | Como a CSP o atende |
|---|---|
| Supabase Data API/Auth (`fetch`) e Realtime (WebSocket) | `connect-src` com `https://<ref>.supabase.co` e `wss://<ref>.supabase.co` da env, sem curinga. Storage não é usado (sem upload de foto) |
| Bundles do Next e `import()` sob demanda (jogos, lottie) | Nonce + `'strict-dynamic'`: os chunks carregados por script com nonce são confiáveis (PoC: chunk do lottie carregou) |
| lottie-web | `lottie_light`: sem `eval`; estilos via CSSOM (`element.style.x = …`, que a CSP não bloqueia); JSON da animação por XHR para `'self'`. Ver 8.5 |
| Service worker e manifest | `worker-src 'self'`, `manifest-src 'self'`; `sw.js` com CSP própria (PoC: `register('/sw.js')` ok) |
| `next/font` (Pixelify Sans, Nunito) | Baixadas no build e servidas de `/_next/static/media`: `font-src 'self'` (PoC com Nunito ok) |
| Twemoji (imagens das palavras) | **Servir de `'self'`**: copiar no build só os SVGs usados para `public/brand/twemoji/` (crédito CC BY 4.0), sem CDN em runtime. `img-src 'self'` basta |
| Imagens `data:`/`blob:` | Placeholders do `next/image` e imagens geradas localmente; não abrem execução de script |
| Formulários / Server Actions | `form-action 'self'` |
| Push (Web Push) | O envio é servidor → serviço de push; o navegador recebe pelo SW. A CSP da página não interfere |

### 8.5 lottie-web: inspeção e build recomendada

`npm pack lottie-web@5.13.0` num diretório fora do repositório (`sha256` do tgz e integridade do registry em `lottie-web-inspecao.txt`), sem scripts de instalação:

| Build | `eval(` | `new Function` | `setAttribute('style')` | Web Worker | `<style>`/`<link>` injetado |
|---|---|---|---|---|---|
| `build/player/lottie.js` (padrão, `main`) | **1** (motor de expressões do After Effects) | 0 | 0 | só com `useWebWorker(true)` | só se a animação declarar fontes externas |
| `build/player/lottie_svg.js` / `esm/lottie_svg.min.js` | **1** | 0 | 0 | idem | idem |
| `build/player/lottie_light.js` / `esm/lottie_light.min.js` | **0** | 0 | 0 | idem (padrão desligado → roda no thread principal, sem `blob:`) | idem |

As 8 animações da marca (`sprites-animacao/lottie/*.json`, bodymovin 5.7.4) não têm expressões, camadas de texto, imagens nem fontes. **Recomendação:** `const { default: lottie } = await import('lottie-web/build/player/lottie_light')` com `renderer: 'svg'`. Nunca a build padrão (exigiria `'unsafe-eval'`) e nunca `useWebWorker(true)` (exigiria `worker-src blob:`). Na PoC a animação `01_correct_answer.json` renderizou com a CSP estrita no Chromium e no WebKit, sem violação. Checagem para animações novas (o lead-design roda antes de publicar):

```js
// node check-lottie.mjs public/brand/lottie/*.json — falha se houver expressão, texto, fonte ou imagem externa
import { readFileSync } from 'node:fs';
let bad = 0;
for (const f of process.argv.slice(2)) {
  const j = JSON.parse(readFileSync(f, 'utf8'));
  let expr = 0, text = 0;
  const walk = (o) => { if (Array.isArray(o)) return o.forEach(walk); if (o && typeof o === 'object') { if (typeof o.x === 'string') expr++; if (o.ty === 5) text++; Object.values(o).forEach(walk); } };
  walk(j.layers); walk(j.assets ?? []);
  const ext = (j.assets ?? []).filter((a) => a.p && !String(a.p).startsWith('data:')).length;
  const fonts = (j.fonts?.list ?? []).length;
  if (expr || text || ext || fonts) { bad++; console.error(`${f}: expressões=${expr} texto=${text} imagensExternas=${ext} fontes=${fonts}`); }
}
process.exit(bad ? 1 : 0);
```

### 8.6 Bloco opcional — Cloudflare Turnstile (CAPTCHA do Auth, SR-FE-11)

Só nas rotas de `TURNSTILE_PATHS`. O proxy chama `buildCsp({ …, turnstile: true })`, que acrescenta:

- `script-src … https://challenges.cloudflare.com`: com `'strict-dynamic'` os navegadores CSP3 ignoram o host, que fica só como fallback CSP2. O que autoriza o script é o **nonce**: carregar `api.js` com `<Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" nonce={nonce} strategy="afterInteractive" />`, com `nonce = (await headers()).get('x-nonce')` no layout de `(auth)`. Segundo a doc da Cloudflare, o Turnstile propaga o nonce aos recursos que carrega e funciona com `'strict-dynamic'`.
- `frame-src https://challenges.cloudflare.com` (o widget é um iframe).
- `connect-src`: nada extra, a menos que se use o modo pre-clearance (exige `'self'`, que já está).

Não validado na PoC: exigiria site key e acesso ao host da Cloudflare. Verificar no E2E da Onda 1 (SR-FE-65).

### 8.7 Código pronto (validado na PoC)

**`src/lib/security/headers.ts`** (lead-frontend; módulo puro, importável pelo `next.config.ts` e pelo proxy):

```ts
// src/lib/security/headers.ts
// Fonte única dos cabeçalhos de segurança. Módulo PURO (sem `server-only`, sem `next/headers`):
// é importado por `next.config.ts` (build) e por `src/proxy.ts` (runtime).

/** Rotas pré-renderizadas (SSG no CDN). Recebem a CSP SEM nonce via next.config `headers()`.
 *  Incluir uma rota aqui exige revisão de segurança (SR-FE-53): nada de conteúdo de usuário nela. */
export const STATIC_PATHS = ['/', '/termos', '/privacidade', '/offline'] as const;

/** Rotas de autenticação que carregam o Cloudflare Turnstile (SR-FE-11). Ajustar aos nomes de docs/frontend/rotas.md. */
export const TURNSTILE_PATHS = ['/entrar', '/cadastrar', '/recuperar-senha'] as const;

export type CspOptions = {
  /** Nonce por requisição (páginas dinâmicas). Ausente => política das páginas estáticas. */
  nonce?: string;
  /** true só em `next dev` (HMR/React exigem relaxamentos que NUNCA vão para produção). */
  isDev: boolean;
  /** NEXT_PUBLIC_SUPABASE_URL, ex.: https://<ref>.supabase.co (local: http://127.0.0.1:54321). */
  supabaseUrl: string;
  /** NEXT_PUBLIC_SITE_URL; https => adiciona upgrade-insecure-requests. */
  siteUrl: string;
  /** Libera Cloudflare Turnstile (só nas rotas de TURNSTILE_PATHS). */
  turnstile?: boolean;
  /** Endpoint same-origin de relatórios (fase Report-Only). */
  reportPath?: string;
};

const TURNSTILE_ORIGIN = 'https://challenges.cloudflare.com';

/** Deriva as origens https:// e wss:// do projeto Supabase. Recusa curinga, caminho e http fora de loopback. */
export function supabaseOrigins(supabaseUrl: string, isDev: boolean): { http: string; ws: string } {
  const url = new URL(supabaseUrl);
  if (url.hostname.includes('*')) throw new Error('NEXT_PUBLIC_SUPABASE_URL: curinga não permitido na CSP');
  if (url.pathname !== '/' || url.search || url.hash) {
    throw new Error('NEXT_PUBLIC_SUPABASE_URL: use só a origem (sem caminho, query ou hash)');
  }
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (!isDev && url.protocol !== 'https:' && !loopback) {
    throw new Error('NEXT_PUBLIC_SUPABASE_URL: https obrigatório fora do ambiente local');
  }
  return { http: url.origin, ws: `${url.protocol === 'https:' ? 'wss:' : 'ws:'}//${url.host}` };
}

export function buildCsp(o: CspOptions): string {
  const supabase = supabaseOrigins(o.supabaseUrl, o.isDev);
  const site = new URL(o.siteUrl);

  const scriptSrc = o.nonce
    ? ["'self'", `'nonce-${o.nonce}'`, "'strict-dynamic'"] // páginas dinâmicas
    : ["'self'", "'unsafe-inline'"]; // páginas estáticas: o SSG do Next tem <script> inline sem nonce
  if (o.isDev) scriptSrc.push("'unsafe-eval'"); // React dev usa eval para stacks; nunca em produção
  if (o.turnstile) scriptSrc.push(TURNSTILE_ORIGIN); // ignorado por navegadores CSP3 (strict-dynamic); fallback CSP2

  const connectSrc = ["'self'", supabase.http, supabase.ws];
  if (o.isDev) connectSrc.push(`${site.protocol === 'https:' ? 'wss:' : 'ws:'}//${site.host}`); // HMR

  const directives: Array<[string, string[]]> = [
    ['default-src', ["'self'"]],
    ['script-src', scriptSrc],
    ['style-src', ["'self'", "'unsafe-inline'"]], // risco aceito (ver §8): atributos style do React/Radix
    ['img-src', ["'self'", 'data:', 'blob:']],
    ['font-src', ["'self'"]], // next/font hospeda as fontes do Google no próprio domínio
    ['connect-src', connectSrc],
    ['media-src', ["'none'"]], // o app não tem áudio/vídeo
    ['worker-src', ["'self'"]], // public/sw.js; lottie light sem Web Worker
    ['manifest-src', ["'self'"]],
    ['frame-src', o.turnstile ? [TURNSTILE_ORIGIN] : ["'none'"]],
    ['object-src', ["'none'"]],
    ['base-uri', ["'none'"]],
    ['form-action', ["'self'"]],
    ['frame-ancestors', ["'none'"]],
  ];
  if (o.reportPath) directives.push(['report-uri', [o.reportPath]]);

  const parts = directives.map(([name, values]) => `${name} ${values.join(' ')}`);
  if (!o.isDev && site.protocol === 'https:') parts.push('upgrade-insecure-requests');
  return parts.join('; ');
}

/** Cabeçalhos estáticos aplicados a todas as respostas (next.config `headers()`). */
export const baseSecurityHeaders: Array<{ key: string; value: string }> = [
  // Sem `preload` até a decisão de domínio próprio (Onda 5).
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
  {
    key: 'Permissions-Policy',
    value: [
      'camera=()',
      'microphone=()',
      'geolocation=()',
      'accelerometer=()',
      'gyroscope=()',
      'magnetometer=()',
      'payment=()',
      'usb=()',
      'serial=()',
      'hid=()',
      'midi=()',
      'display-capture=()',
      'screen-wake-lock=()',
      'xr-spatial-tracking=()',
      'browsing-topics=()',
      'fullscreen=(self)',
    ].join(', '),
  },
];

/** Nome do cabeçalho conforme a fase do rollout (CSP_MODE=report-only|enforce; padrão enforce). */
export function cspHeaderName(mode: string | undefined): string {
  return mode === 'report-only' ? 'Content-Security-Policy-Report-Only' : 'Content-Security-Policy';
}
```

**`next.config.ts`** (lead-frontend; soma ao arquivo atual do lead-infra, que já valida a env e tem `poweredByHeader: false`):

```ts
import type { NextConfig } from "next";

import { assertValidEnv, EnvValidationError } from "./src/lib/env.ts";
import { STATIC_PATHS, baseSecurityHeaders, buildCsp, cspHeaderName } from "./src/lib/security/headers.ts";

try {
  assertValidEnv(process.env);
} catch (error) {
  if (error instanceof EnvValidationError) {
    console.error(`\n${error.message}\n`);
    process.exit(1);
  }
  throw error;
}

const isDev = process.env.NODE_ENV === "development";
// CSP das páginas ESTÁTICAS (SSG no CDN): sem nonce, montada no build a partir da env já validada.
const staticCsp = buildCsp({
  isDev,
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL!,
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL!,
  reportPath: process.env.CSP_MODE === "report-only" ? "/api/csp-report" : undefined,
});
const cspHeader = cspHeaderName(process.env.CSP_MODE);

const nextConfig: NextConfig = {
  poweredByHeader: false,
  agentRules: false,
  productionBrowserSourceMaps: false,
  async headers() {
    return [
      { source: "/:path*", headers: baseSecurityHeaders },
      ...STATIC_PATHS.map((source) => ({ source, headers: [{ key: cspHeader, value: staticCsp }] })),
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'; connect-src 'self'" },
        ],
      },
    ];
  },
};

export default nextConfig;
```

**`src/proxy.ts`** (lead-frontend; nonce/CSP + sessão do `@supabase/ssr` no mesmo arquivo):

```ts
// src/proxy.ts — Next.js 16 (substitui o antigo middleware.ts). Duas responsabilidades no MESMO arquivo:
// (1) nonce + CSP por requisição nas páginas dinâmicas; (2) refresh de sessão do @supabase/ssr.
// A CSP é aplicada na resposta FINAL (a que o setAll construiu por último, ou o redirect) e os
// cookies/cabeçalhos do Supabase são preservados: nenhuma responsabilidade apaga a outra.
import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { STATIC_PATHS, TURNSTILE_PATHS, buildCsp, cspHeaderName } from '@/lib/security/headers';

const STATIC = new Set<string>(STATIC_PATHS);
const TURNSTILE = new Set<string>(TURNSTILE_PATHS);
const PROTECTED_PREFIXES = ['/inicio', '/estudar', '/revisao', '/jogos', '/ranking', '/chat', '/perfil', '/admin'];

function createNonce(): string {
  const bytes = new Uint8Array(16); // 128 bits
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes));
}

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  // Páginas estáticas: CSP sem nonce vem do next.config; sem sessão aqui (mantém o SSG/CDN).
  if (STATIC.has(path)) return NextResponse.next();

  const nonce = createNonce();
  const csp = buildCsp({
    nonce,
    isDev: process.env.NODE_ENV === 'development',
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL!,
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL!,
    turnstile: TURNSTILE.has(path),
    reportPath: process.env.CSP_MODE === 'report-only' ? '/api/csp-report' : undefined,
  });
  const cspHeader = cspHeaderName(process.env.CSP_MODE);

  // Recria os cabeçalhos da requisição a cada chamada: request.cookies.set() (no setAll) altera
  // request.headers, então uma cópia feita antes ficaria com cookies velhos.
  const forward = () => {
    const headers = new Headers(request.headers);
    headers.set('x-nonce', nonce);
    headers.set(cspHeader, csp); // o Next lê o nonce deste cabeçalho DA REQUISIÇÃO ao renderizar
    return NextResponse.next({ request: { headers } });
  };

  let response = forward();

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, cacheHeaders) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = forward();
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
          // Cache-Control/Expires/Pragma do @supabase/ssr: resposta que grava sessão nunca vai ao CDN.
          Object.entries(cacheHeaders).forEach(([key, value]) => response.headers.set(key, value));
        },
      },
    },
  );

  // Nada entre createServerClient e getClaims (padrão do @supabase/ssr).
  const { data } = await supabase.auth.getClaims();

  // Redirect de UX apenas; a autorização real fica no servidor (DAL requireUser/requireAdmin, SR-FE-05..07).
  if (!data?.claims && PROTECTED_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`))) {
    const url = request.nextUrl.clone();
    url.pathname = '/entrar';
    url.search = '';
    const redirect = NextResponse.redirect(url);
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie)); // preserva cookies do Supabase
    ['cache-control', 'expires', 'pragma'].forEach((h) => {
      const v = response.headers.get(h);
      if (v) redirect.headers.set(h, v);
    });
    response = redirect;
  }

  response.headers.set(cspHeader, csp);
  return response;
}

export const config = {
  matcher: [
    // Tudo, exceto assets estáticos, imagens otimizadas, service worker, manifest, arquivos públicos
    // e a rota de cron (autenticada só pelo Bearer CRON_SECRET; a Vercel não segue redirect — SR-FE-19).
    '/((?!_next/static|_next/image|api/cron/|favicon.ico|sw.js|manifest.webmanifest|brand/|icons/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|json|txt|xml)$).*)',
  ],
};
```

Notas de integração: (1) `CSP_MODE` é variável **de servidor** nova (`report-only` | `enforce`, padrão `enforce`); o lead-infra a acrescenta em `env.md`/`.env.example`/`env.ts`. (2) Os nomes de rota (`/entrar`, `/cadastrar`, prefixos protegidos) seguem o plano e devem ser conferidos com `docs/frontend/rotas.md` (Onda 1). (3) O coletor `/api/csp-report` (SR-FE-68) está na evidência `poc-src/src/app/api/csp-report/route.ts`.

### 8.8 Validação na PoC (app descartável fora do repositório)

App em diretório temporário (scratchpad) com next 16.4.3, react 19.3.1, @supabase/ssr 0.12.7, supabase-js 2.118.0 e lottie-web 5.13.0, env fictícia (`*-example-not-a-secret`), `pnpm build && pnpm start` em `localhost:3107` e stub local de Auth em `127.0.0.1:3207` (nenhum host externo).

| Verificação | Resultado | Evidência |
|---|---|---|
| Build: `/`, `/termos`, `/offline` estáticas (`○`); `/inicio`, `/entrar` dinâmicas (`ƒ`) | ok | `poc-cabecalhos-final.txt` |
| `curl -sI /`: CSP sem nonce + HSTS, nosniff, Referrer, XFO, COOP, CORP, Permissions-Policy; sem `X-Powered-By`; `Cache-Control: s-maxage=31536000` | ok | `poc-cabecalhos-A.txt` |
| `curl -sI /inicio`: CSP com nonce e `connect-src 'self' https://<ref>.supabase.co wss://<ref>.supabase.co`; `Cache-Control: private, no-cache, no-store…`; nonce muda a cada requisição | ok | `poc-cabecalhos-A.txt` |
| Nonce do cabeçalho em 11/11 `<script>` do HTML | ok | `poc-cabecalhos-A.txt`, `poc-cabecalhos-final.txt` |
| Sessão expirada → refresh → `set-cookie` + `cache-control`/`expires`/`pragma` do Supabase **e** CSP com nonce na mesma resposta; sem sessão → 307 com CSP | ok | `poc-cabecalhos-final.txt`, `poc-cabecalhos-B.txt` |
| `/entrar` com `frame-src https://challenges.cloudflare.com`; `/inicio` com `frame-src 'none'` | ok | `poc-cabecalhos-final.txt` |
| `/sw.js` com `no-cache, no-store, must-revalidate` e CSP própria; `/api/me` com `private, no-store` | ok | `poc-cabecalhos-A.txt` |
| Navegador (Playwright, Chromium e WebKit): landing e `/inicio` sem violação; SW registrado; fonte carregada; atributo `style` aplicado; lottie light renderiza SVG; `new Function` → `EvalError`; `onerror` e `<script>` injetados bloqueados na rota dinâmica; câmera/geolocalização `false` no Chromium; console sem aviso de Permissions-Policy | ok | `poc-navegador-csp.json` |
| Mesma injeção numa página estática (`'unsafe-inline'`) **executa** (risco residual do T-HDR-02) | confirmado | `poc-navegador-csp-B.json` |
| `next dev`: sem violação, Lottie ok, `'unsafe-eval'` só em dev | ok | `poc-navegador-csp-dev.json` |
| Report-Only (`CSP_MODE=report-only`): cabeçalho `-Report-Only` com `report-uri`, nonce aplicado; coletor 415/413/204, log sem query string | ok | `poc-cabecalhos-B.txt` |
| Testes unitários de `buildCsp()` | 10/10 | `csp-unit.txt` |
| `next.config.ts` exatamente como em 8.7 (com o `assertValidEnv` do `src/lib/env.ts` do projeto, copiado só para leitura): build ok, cabeçalhos idênticos; URL com curinga recusada no build | ok | `poc-next-config-anexo.txt` |
| `.next/static` sem segredo (sentinelas e padrões) | 0 achados | `check-client-bundle.txt` |

Não validado na PoC: Realtime por `wss` real (exige Supabase local completo) e o widget Turnstile real. Ficam para o E2E da Onda 1/4 (SR-FE-65).

### 8.9 Rollout: Report-Only → enforce

1. **Onda 1–3, local e CI:** enforce desde o primeiro dia em `next dev` e no E2E. A fixture do SR-FE-65 falha o teste em qualquer violação, o que pega quebra cedo e de graça.
2. **Preview (Vercel):** `CSP_MODE=report-only` nos primeiros deploys. As violações aparecem no console, no E2E (o evento `securitypolicyviolation` dispara também em Report-Only) e, opcionalmente, nos logs de função via `/api/csp-report` (SR-FE-68). Nenhum serviço pago.
3. **Gate da Onda 4:** E2E de landing, login com Turnstile, jogo com Lottie e chat sem violação por 1 semana → `CSP_MODE=enforce` no Preview.
4. **Onda 5:** Production é lançada em enforce (SR-FE-64). O coletor pode ser removido. Voltar a Report-Only só como contingência registrada, por até 7 dias.

### 8.10 Como verificar no projeto real

```bash
# Cabeçalhos (trocar a URL; com sessão: -H "Cookie: sb-<ref>-auth-token=<sessão de teste>")
curl -sI https://<site>/            | grep -i -E "content-security|strict-transport|x-frame|permissions-policy|referrer|nosniff|cross-origin|cache-control|x-powered-by"
curl -sI https://<site>/inicio      | grep -i -E "content-security|cache-control"
curl -sI https://<site>/sw.js       | grep -i -E "cache-control|content-type|content-security"
# Nonce do cabeçalho presente em todos os <script>
H=$(curl -s -D - -o page.html -H "Cookie: <sessão de teste>" https://<site>/inicio | tr -d '\r')
N=$(echo "$H" | grep -i '^content-security-policy:' | sed -E "s/.*'nonce-([^']+)'.*/\1/")
echo "$(grep -o "<script[^>]*nonce=\"$N\"" page.html | wc -l) de $(grep -o '<script' page.html | wc -l)"
```

Fixture Playwright (lead-frontend/lead-qa, `tests/e2e/fixtures/csp.ts`). O mecanismo de captura do evento foi validado na PoC; a fixture é a transcrição para `@playwright/test`:

```ts
import { test as base, expect } from '@playwright/test';

export const test = base.extend<{ cspGuard: void }>({
  cspGuard: [
    async ({ page }, use) => {
      const violations: string[] = [];
      await page.exposeFunction('__reportCsp', (v: string) => violations.push(v));
      await page.addInitScript(() => {
        document.addEventListener('securitypolicyviolation', (e) =>
          (window as unknown as { __reportCsp(v: string): void }).__reportCsp(
            `${e.effectiveDirective} <- ${e.blockedURI || 'inline'} @ ${location.pathname}`,
          ),
        );
      });
      page.on('console', (m) => {
        if (/Content Security Policy|Permissions-Policy|Unrecognized feature/i.test(m.text())) violations.push(m.text());
      });
      await use();
      expect(violations, 'violações de CSP/Permissions-Policy').toEqual([]);
    },
    { auto: true },
  ],
});
```

Segredos no bundle: job `client-bundle` (§9) e, localmente, `node check-client-bundle.mjs .next/static` (script em `poc-src/scripts/`).

### 8.11 Fontes (consultadas em 2026-10-29)

- Next.js 16.4.3, doc empacotada: `node_modules/next/dist/docs/01-app/02-guides/content-security-policy.md`, `.../03-api-reference/03-file-conventions/proxy.md`, `.../05-config/01-next-config-js/headers.md`, `.../02-guides/progressive-web-apps.md` (§8), `.../02-guides/self-hosting.md`.
- Supabase, Next.js server-side auth: https://supabase.com/docs/guides/auth/server-side/nextjs
- Cloudflare Turnstile e CSP: https://developers.cloudflare.com/turnstile/reference/content-security-policy/
- Vercel HSTS/TLS: https://vercel.com/docs/cdn-security/encryption
- lottie-web 5.13.0: tarball do registry npm (inspeção local).

## 9. Job de CI de segurança recomendado

### 9.1 Visão geral

Workflow separado `.github/workflows/security.yml` (o lead-infra incorpora; o `ci.yml` atual não muda). Nenhum job usa `secrets.*`, todos com `contents: read`.

| Job | Ferramenta (versão) | Falha quando | Requisitos |
|---|---|---|---|
| `secrets` | gitleaks v8.30.1 (imagem oficial por digest) — histórico completo + árvore | Qualquer segredo | SR-IN-36 |
| `workflows` | actionlint 1.7.12 (com shellcheck 0.11.0) + zizmor 1.31.1 offline | Erro de sintaxe/shell ou achado do zizmor | SR-IN-39, SR-IN-40 |
| `dependencies` | `pnpm audit --prod --audit-level high`, `pnpm audit signatures`, OSV-Scanner v2.7.0 | Vuln high/critical de produção, assinatura inválida, vuln no OSV | SR-IN-32, SR-IN-33 |
| `sast` | Semgrep OSS 1.183.0 (`p/typescript`, `p/react`, `p/nextjs`, `p/javascript`, `p/secrets`) | Qualquer achado (`--error`) | SR-IN-42 |
| `client-bundle` | build + varredura de `.next/static` | Sentinela/padrão de segredo no bundle | SR-IN-41 |
| `db-security` | Supabase CLI 2.122.0 local: `test db` + `db advisors` | pgTAP vermelho (inclui o gate SR-DA-54) ou lint de segurança nível ERROR | SR-IN-43 |

Gatilhos: `pull_request`, `push` na `main`, semanal (segunda 06:17 de Brasília, para advisories novos) e manual.

### 9.2 YAML completo (validado)

Cópia idêntica em `evidencias/2026-10-29/seguranca-infra-supplychain/security.yml` (sha256 `181de75a5247d0e29ac498a273319402fed0c763cc5661b6d2d3b2859b1bb4a1`): actionlint 0 erros e zizmor 0 achados, nas personas padrão e auditor.

```yaml
name: Security

# Gate de segurança do BitEnglish (anexo de plataforma, bloco 9). Nenhum job precisa de segredo.
on:
  pull_request:
  push:
    branches: [main]
  schedule:
    - cron: "17 9 * * 1" # segunda 06:17 (Brasília): pega advisories novos mesmo sem commit
  workflow_dispatch:

permissions:
  contents: read

concurrency:
  group: ${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true

jobs:
  secrets:
    name: Gitleaks (árvore + histórico)
    runs-on: ubuntu-24.04
    timeout-minutes: 10
    permissions:
      contents: read
    steps:
      - name: Checkout (histórico completo)
        uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          fetch-depth: 0
          persist-credentials: false

      - name: Gitleaks (binário oficial via imagem fixada por digest, sem gitleaks-action)
        run: |
          config_args=()
          if [ -f .gitleaks.toml ]; then config_args=(--config .gitleaks.toml); fi
          # ghcr.io/gitleaks/gitleaks:v8.30.1
          docker run --rm -v "$PWD:/repo" -w /repo \
            ghcr.io/gitleaks/gitleaks@sha256:c00b6bd0aeb3071cbcb79009cb16a60dd9e0a7c60e2be9ab65d25e6bc8abbb7f \
            git "${config_args[@]}" --redact --no-banner --exit-code 1 .
          docker run --rm -v "$PWD:/repo" -w /repo \
            ghcr.io/gitleaks/gitleaks@sha256:c00b6bd0aeb3071cbcb79009cb16a60dd9e0a7c60e2be9ab65d25e6bc8abbb7f \
            dir "${config_args[@]}" --redact --no-banner --exit-code 1 .

  workflows:
    name: Lint dos workflows (actionlint + zizmor)
    runs-on: ubuntu-24.04
    timeout-minutes: 5
    permissions:
      contents: read
    steps:
      - name: Checkout
        uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          persist-credentials: false

      - name: actionlint (inclui shellcheck dos blocos run)
        run: |
          # rhysd/actionlint:1.7.12
          docker run --rm -v "$PWD:/repo" -w /repo \
            rhysd/actionlint@sha256:b1934ee5f1c509618f2508e6eb47ee0d3520686341fec936f3b79331f9315667 -color

      - name: zizmor (offline, sem token)
        run: |
          # ghcr.io/zizmorcore/zizmor:1.31.1
          docker run --rm -v "$PWD:/repo" -w /repo \
            ghcr.io/zizmorcore/zizmor@sha256:42d409dbb851d4c5d35a058cf042b828bea1e3f2884378c526eb0974780e18d9 \
            --offline --no-progress .github/

  dependencies:
    name: pnpm audit + OSV-Scanner
    runs-on: ubuntu-24.04
    timeout-minutes: 10
    permissions:
      contents: read
    steps:
      - name: Checkout
        uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          persist-credentials: false

      - name: Setup pnpm (versão do campo packageManager)
        uses: pnpm/action-setup@ea17c68df8912ef543352723c149a84f56e3d413 # v6.1.0

      - name: Setup Node.js
        uses: actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1 # v7.1.0
        with:
          node-version: "24"

      - name: pnpm audit (produção, corte em high)
        run: pnpm audit --prod --audit-level high

      - name: Assinaturas do registry (pnpm audit signatures)
        run: pnpm audit signatures

      - name: pnpm audit (dev, informativo)
        continue-on-error: true
        run: pnpm audit --dev --audit-level critical

      - name: OSV-Scanner no pnpm-lock.yaml
        run: |
          # ghcr.io/google/osv-scanner:v2.7.0
          docker run --rm -v "$PWD:/src:ro" \
            ghcr.io/google/osv-scanner@sha256:4f3b7e2c64b9d38a5febc5a7e4a3dfef1d1362f726dea7a2ef4762b46469fcd0 \
            scan source --lockfile /src/pnpm-lock.yaml --format table

  sast:
    name: Semgrep (TypeScript/React/Next.js)
    runs-on: ubuntu-24.04
    timeout-minutes: 15
    permissions:
      contents: read
    steps:
      - name: Checkout
        uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          persist-credentials: false

      - name: Semgrep OSS (código fica no runner; --metrics=off)
        run: |
          # semgrep/semgrep:1.183.0
          docker run --rm -v "$PWD:/src" -w /src \
            semgrep/semgrep@sha256:2e45517a85e13a9cca14a2a00df6bb48affd66b8ebfae1b0991cd57578362fb0 \
            semgrep scan --metrics=off --disable-version-check --error \
              --config p/typescript --config p/react --config p/nextjs \
              --config p/javascript --config p/secrets \
              --exclude supabase/types --exclude .next --exclude node_modules .

  client-bundle:
    name: Segredos no bundle do cliente (.next/static)
    runs-on: ubuntu-24.04
    timeout-minutes: 15
    permissions:
      contents: read
    # Valores SENTINELA fictícios (contêm EXAMPLE para a allowlist do gitleaks): se algum aparecer no bundle do navegador, um segredo de servidor vazou.
    env:
      NEXT_TELEMETRY_DISABLED: "1"
      NEXT_PUBLIC_SUPABASE_URL: http://127.0.0.1:54321
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: sb_publishable_EXAMPLE_not_a_real_key
      NEXT_PUBLIC_SITE_URL: http://localhost:3000
      SUPABASE_SECRET_KEY: sb_secret_EXAMPLE_canary_ci_bundle_0001
      CRON_SECRET: EXAMPLE-canary-cron-secret-ci-bundle-00001
      VAPID_PRIVATE_KEY: EXAMPLEcanaryVapidPrivateKeyCiBundleCheck01
      VAPID_SUBJECT: mailto:ci@example.com
      AI_TUTOR_ENABLED: "false"
      ANTHROPIC_API_KEY: sk-ant-EXAMPLE-canary-ci-bundle-check-0000000
    steps:
      - name: Checkout
        uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          persist-credentials: false

      - name: Setup pnpm (versão do campo packageManager)
        uses: pnpm/action-setup@ea17c68df8912ef543352723c149a84f56e3d413 # v6.1.0

      - name: Setup Node.js
        uses: actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1 # v7.1.0
        with:
          node-version: "24"
          cache: pnpm

      - name: Install
        run: pnpm install --frozen-lockfile

      - name: Build
        run: pnpm build

      - name: Procurar segredos de servidor em .next/static
        env:
          BUNDLE_DIR: .next/static
          CANARY_VALUES: ${{ env.SUPABASE_SECRET_KEY }},${{ env.CRON_SECRET }},${{ env.VAPID_PRIVATE_KEY }},${{ env.ANTHROPIC_API_KEY }}
        run: |
          node --input-type=module <<'EOF'
          import { readdirSync, readFileSync, statSync } from 'node:fs';
          import { join } from 'node:path';

          const root = process.env.BUNDLE_DIR;
          const canaries = (process.env.CANARY_VALUES ?? '').split(',').map((s) => s.trim()).filter((s) => s.length >= 12);
          const patterns = [
            ['supabase-secret-key', /sb_secret_[A-Za-z0-9_-]{8,}/g],
            ['anthropic-api-key', /sk-ant-[A-Za-z0-9_-]{16,}/g],
            ['private-key-pem', /-----BEGIN (?:EC |RSA )?PRIVATE KEY-----/g],
          ];
          const jwtRe = /eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g;
          const names = /\b(SUPABASE_SECRET_KEY|SUPABASE_SERVICE_ROLE_KEY|CRON_SECRET|VAPID_PRIVATE_KEY|ANTHROPIC_API_KEY)\b/g;
          const files = [];
          (function walk(dir) {
            for (const entry of readdirSync(dir)) {
              const p = join(dir, entry);
              if (statSync(p).isDirectory()) walk(p);
              else if (/\.(m?js|css|json|html|txt|map)$/.test(entry)) files.push(p);
            }
          })(root);
          let failures = 0;
          for (const file of files) {
            const text = readFileSync(file, 'utf8');
            for (const [label, re] of patterns) {
              for (const m of text.matchAll(re)) {
                failures++;
                console.log(`::error file=${file}::${label} encontrado (${m[0].slice(0, 12)}...)`);
              }
            }
            for (const m of text.matchAll(jwtRe)) {
              try {
                const payload = JSON.parse(Buffer.from(m[0].split('.')[1], 'base64url').toString('utf8'));
                if (payload.role === 'service_role') {
                  failures++;
                  console.log(`::error file=${file}::JWT legado com role=service_role no bundle`);
                }
              } catch {}
            }
            for (const c of canaries) {
              if (text.includes(c)) {
                failures++;
                console.log(`::error file=${file}::valor sentinela de segredo de servidor no bundle`);
              }
            }
            for (const m of text.matchAll(names)) console.log(`::warning file=${file}::nome de variável de servidor no bundle: ${m[1]}`);
          }
          console.log(`arquivos verificados: ${files.length}; falhas: ${failures}`);
          process.exit(failures > 0 ? 1 : 0);
          EOF

  db-security:
    name: Banco — pgTAP + gate de RLS + Security Advisor
    runs-on: ubuntu-24.04
    timeout-minutes: 25
    permissions:
      contents: read
    steps:
      - name: Checkout
        uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          persist-credentials: false

      - name: Setup pnpm (versão do campo packageManager)
        uses: pnpm/action-setup@ea17c68df8912ef543352723c149a84f56e3d413 # v6.1.0

      - name: Setup Node.js
        uses: actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1 # v7.1.0
        with:
          node-version: "24"
          cache: pnpm

      - name: Install (CLI supabase como devDependency)
        run: pnpm install --frozen-lockfile

      - name: Subir Supabase local (só o necessário)
        run: pnpm exec supabase start -x studio,imgproxy,edge-runtime,logflare,vector,mailpit,supavisor

      - name: Testes pgTAP (inclui supabase/tests/database/000_security_gate.test.sql do lead-dados)
        run: pnpm exec supabase test db

      - name: Security Advisor do Supabase (lints) no banco local
        run: pnpm exec supabase db advisors --local --type security --level warn --fail-on error

      - name: Parar Supabase local
        if: always()
        run: pnpm exec supabase stop --no-backup
```

SHAs e digests resolvidos em 2026-10-29: `actions/checkout` v7.0.1 = `3d3c42e5…` (tag leve), `actions/setup-node` v7.1.0 = `949feb24…` (tag leve), `pnpm/action-setup` v6.1.0 = `ea17c68d…` (commit da tag anotada `^{}`); conferem com o `ci.yml` do lead-infra (`shas-actions.txt`). Digests das imagens em `imagens-docker.txt`.

### 9.3 Validação de cada comando

| Comando | Onde foi testado | Resultado | Evidência |
|---|---|---|---|
| actionlint sobre `security.yml` | cópia do workflow | 0 erros (shellcheck incluso) | `actionlint.txt` |
| zizmor `--offline` (padrão e `--persona=auditor`) | cópia do workflow + `dependabot.yml` proposto | 0 achados. No `.github/` atual do lead-infra: 2 achados médios `dependabot-cooldown` | `zizmor.txt` |
| gitleaks `git`/`dir` com `.gitleaks.toml` proposto | repositório git descartável com 4 segredos aleatórios num commit já removido | `git`: 5 achados, saída 1; `dir`: 0; `.env.example` com EXAMPLE ignorado | `gitleaks-teste.txt` |
| gitleaks sobre a própria pasta de evidências | evidências | 0 achados (por isso as sentinelas do CI contêm "EXAMPLE") | `gitleaks-teste.txt` |
| `pnpm audit --prod --audit-level high` e `pnpm audit signatures` só com `package.json` + lockfile | lockfile da PoC | 0 vulns; 86 pacotes com assinatura verificada | `osv-audit-poc.txt` |
| OSV-Scanner `scan source --lockfile` | lockfile da PoC | 86 pacotes, sem achados | `osv-audit-poc.txt` |
| Semgrep com os 5 rulesets e `--metrics=off` | código da PoC | 110 regras, 0 achados, saída 0 | `semgrep-poc.txt` |
| Varredura de `.next/static` | bundle da PoC + controle negativo | 0 falhas no real; 4 erros no plantado | `check-client-bundle.txt` |
| Consultas do gate de banco | Postgres 17 local com fixtures | Detecta exatamente as 4 classes; ignora o que está correto, a allowlist e funções de extensão | `db-gate-sql.txt` |
| `supabase db advisors`, `test db`, `start -x`, `stop --no-backup` | `--help` da CLI 2.122.0 | Flags confirmadas | `supabase-cli-help.txt` |

Não executado: o job `db-security` completo (`supabase start` subindo a stack inteira no runner), porque `supabase/**` é do lead-dados e as migrations estão sendo escritas em paralelo. As consultas foram validadas isoladamente.

Confirmações de flags: gitleaks `git`/`dir` com `--config`, `--redact`, `--exit-code`, `--no-banner` (`ferramentas-help.txt`); OSV-Scanner v2 `scan source --lockfile`, `--format` (idem). No Semgrep 1.183.0, `--metrics=off` está no `--help` ("metrics are disabled altogether and not sent"); as regras são baixadas do registry, o código não sai do runner (sem `semgrep ci`/login). O OSV-Scanner e o `pnpm audit` enviam nome e versão dos pacotes (não código) para `api.osv.dev` e para o registry npm. A `gitleaks-action` não é usada: exige licença para organizações (gratuita, mas é mais um segredo) e seria mais uma action de terceiro. O binário oficial via imagem é MIT e não precisa de nada disso.

### 9.4 `.gitleaks.toml` proposto (config de scanner do lead-seguranca, criar na Onda 1)

```toml
# .gitleaks.toml — regras extras do BitEnglish (estende as regras padrão do gitleaks)
title = "bitenglish"

[extend]
useDefault = true

[[rules]]
id = "supabase-secret-key"
description = "Chave secreta do Supabase (formato novo sb_secret_)"
regex = '''sb_secret_[A-Za-z0-9_-]{20,}'''
keywords = ["sb_secret_"]

[[rules]]
id = "supabase-service-role-jwt"
description = "JWT legado do Supabase com role service_role (payload base64)"
regex = '''eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]*(?:c2VydmljZV9yb2xl|NlcnZpY2Vfcm9sZ|zZXJ2aWNlX3JvbG)[A-Za-z0-9_-]*\.[A-Za-z0-9_-]{10,}'''
keywords = ["eyj"]

[[rules]]
id = "vapid-private-key"
description = "Chave privada VAPID atribuída em env/config"
regex = '''(?i)VAPID_PRIVATE_KEY\s*[=:]\s*["']?([A-Za-z0-9_-]{43})\b'''
secretGroup = 1
keywords = ["vapid_private_key"]

[[rules]]
id = "cron-secret"
description = "CRON_SECRET atribuído em env/config"
regex = '''(?i)CRON_SECRET\s*[=:]\s*["']?([A-Za-z0-9_+/=-]{32,})'''
secretGroup = 1
keywords = ["cron_secret"]

[allowlist]
description = "Valores claramente fictícios de exemplo"
regexTarget = "match"
regexes = ['''(?i)example''', '''(?i)not[_-]?a[_-]?(real|secret)''']
paths = ['''(^|/)\.env\.example$''']
```

Hook local opcional (repo privado sem push protection, SR-IN-45), em `.git/hooks/pre-commit` (não versionado):
`docker run --rm -v "$PWD:/repo" -w /repo ghcr.io/gitleaks/gitleaks@sha256:c00b6bd0aeb3071cbcb79009cb16a60dd9e0a7c60e2be9ab65d25e6bc8abbb7f git --staged --config .gitleaks.toml --redact --no-banner .`

### 9.5 Gate de banco para o pgTAP (proposta ao lead-dados, SR-DA-54)

As 4 consultas abaixo foram validadas em Postgres 17 com fixtures que imitam os papéis e os default privileges do Supabase (`db-gate-sql.txt`). Sugestão de arquivo: `supabase/tests/database/000_security_gate.test.sql`. A allowlist de funções liberadas para `anon` é mantida pelo lead-dados e começa vazia.

```sql
begin;
select plan(4);

select is_empty($$
  select format('%I.%I', n.nspname, c.relname) from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind in ('r','p') and not c.relrowsecurity
     and not exists (select 1 from pg_depend d where d.classid = 'pg_class'::regclass and d.objid = c.oid and d.deptype = 'e')
$$, 'toda tabela de public tem RLS habilitada');

select is_empty($$
  select format('%I.%I', n.nspname, c.relname) from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'v'
     and not coalesce(c.reloptions && array['security_invoker=true','security_invoker=on','security_invoker=1'], false)
     and not exists (select 1 from pg_depend d where d.classid = 'pg_class'::regclass and d.objid = c.oid and d.deptype = 'e')
$$, 'toda view de public usa security_invoker');

select is_empty($$
  select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prosecdef
     and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) cfg where cfg like 'search_path=%')
     and not exists (select 1 from pg_depend d where d.classid = 'pg_proc'::regclass and d.objid = p.oid and d.deptype = 'e')
$$, 'toda função SECURITY DEFINER fixa search_path');

select is_empty($$
  select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'EXECUTE')
     and p.proname <> all (array[]::text[])  -- allowlist explícita de funções para anon (vazia por padrão)
     and not exists (select 1 from pg_depend d where d.classid = 'pg_proc'::regclass and d.objid = p.oid and d.deptype = 'e')
$$, 'anon só executa funções da allowlist');

select * from finish();
rollback;
```

Atenção: no Supabase, os default privileges dão `EXECUTE` a `anon`/`authenticated` em toda função nova de `public`, e o Postgres concede `EXECUTE` a `PUBLIC` por padrão. Então cada função precisa de `revoke execute … from public, anon` explícito, ou entra na allowlist com justificativa. O `supabase db advisors --type security` complementa o gate com os lints oficiais (ex.: RLS desligada, view `security definer`, `search_path` mutável).

### 9.6 Supply chain do pnpm (pnpm 12.11; confirmado em pnpm.io)

Acréscimo recomendado ao `pnpm-workspace.yaml` do lead-infra, mantendo a entrada `unrs-resolver: false` já revisada:

```yaml
allowBuilds:
  unrs-resolver: false   # já existente (decisão do lead-infra)
strictDepBuilds: true            # padrão true; explícito para não regredir
dangerouslyAllowAllBuilds: false # padrão false
minimumReleaseAge: 1440          # minutos; o pnpm 12 verifica também as entradas do lockfile
# minimumReleaseAgeExclude:      # só para correção urgente, por versão exata, ex.: ['next@16.4.4']
blockExoticSubdeps: true         # só dependências diretas podem vir de git/URL
trustPolicy: no-downgrade        # falha se a "trust evidence" de um pacote piorar entre versões
engineStrict: true               # padrão false; respeita "engines": { "node": "24.x" }
audit:
  ignore: []                     # GHSA + comentário com motivo, classificação e validade (SR-IN-34)
```

Testado na PoC (`pnpm-supply-chain.txt`): com essa configuração, `pnpm install --frozen-lockfile` passa duas vezes seguidas. Com `minimumReleaseAge: 4320` o mesmo lockfile foi **recusado** (`ERR_PNPM_MINIMUM_RELEASE_AGE_VIOLATION`: uma dependência transitiva publicada 2 dias antes). Prazos maiores exigem regenerar o lockfile e quebram o CI de forma intermitente; por isso a recomendação é 1440 + `cooldown` de 7 dias no Dependabot.

Fatos confirmados (https://pnpm.io/settings, `/settings/build`, `/settings/dependency-resolution`, `/settings/cli`, `/cli/audit`):

- Configurações ficam no `pnpm-workspace.yaml`; o `.npmrc` só vale para auth, registry, TLS e proxy.
- `onlyBuiltDependencies` foi removido na v11 e substituído por `allowBuilds`; o que não está listado em `allowBuilds` fica bloqueado. Defaults: `strictDepBuilds: true` e `dangerouslyAllowAllBuilds: false`.
- `minimumReleaseAge` tem default 1440, não estrito por compatibilidade. `blockExoticSubdeps` tem default `true`. `trustPolicy` aceita `off` (padrão) ou `no-downgrade`. `engineStrict` tem default `false`.
- `pnpm audit`: `--audit-level` com padrão `low`; `--prod`; `audit.ignore` (o antigo `auditConfig.ignoreGhsas` está depreciado); `pnpm audit signatures`; usa o endpoint `/-/npm/v1/security/advisories/bulk` do registry.
- `--frozen-lockfile` como padrão em CI: **não confirmado**, por isso o flag fica explícito.

### 9.7 Dependabot (proposta para `.github/dependabot.yml`, validada com zizmor)

```yaml
version: 2
updates:
  - package-ecosystem: github-actions
    directory: /
    schedule:
      interval: weekly
    cooldown:
      default-days: 7
    groups:
      github-actions:
        patterns:
          - "*"

  - package-ecosystem: npm # cobre pnpm-lock.yaml
    directory: /
    schedule:
      interval: weekly
    open-pull-requests-limit: 5
    cooldown:
      default-days: 7
      semver-major-days: 14
    groups:
      npm-minor-and-patch:
        update-types:
          - minor
          - patch
```

O `cooldown` vale só para version updates; security updates não esperam (doc do GitHub). No repositório, ligar também **Dependabot alerts** e **Dependabot security updates** (Settings › Code security).

### 9.8 SLA de correção e exceções (SR-IN-34)

| Severidade (após análise de alcance) | Prazo até deploy | Exemplo |
|---|---|---|
| CRÍTICA e explorável (RCE, bypass de auth, vazamento de segredo; CVSS ≥ 9 alcançável) | **48 h** | CVE-2025-66478 / CVE-2025-55182 (RSC, CVSS 10.0, publicado em 03/12/2025; corrigido no Next 16.0.7 e posteriores, então a 16.4.3 atual não é afetada). o advisory recomenda também rotacionar os segredos de apps que ficaram expostos sem patch |
| ALTA explorável | 7 dias | — |
| MÉDIA | 30 dias | — |
| BAIXA | 90 dias | — |
| Só dev, não alcançável ou sem correção | Próximo ciclo mensal | Exceção registrada |

Formato da exceção: no `pnpm-workspace.yaml`, `audit.ignore: [GHSA-xxxx]` com comentário `# NAO_ALCANCAVEL: <motivo>; expira AAAA-MM-DD; SEC-NNN`. No `osv-scanner.toml`: `[[IgnoredVulns]] id = "GHSA-…"`, `ignoreUntil = AAAA-MM-DDT00:00:00Z` (≤ 30 dias), `reason = "…"`. Exceção vencida volta a falhar o CI.

### 9.9 Rotação de segredos e chaves (SR-IN-50; ensaiar em staging)

| Segredo | Passos | Impacto/observação |
|---|---|---|
| Secret key do Supabase (`SUPABASE_SECRET_KEY`) | 1) Criar nova secret key (uma por componente: Vercel, backup) em Settings › API Keys. 2) Atualizar a variável Secret em Production na Vercel. 3) Redeploy (env só vale para deploy novo). 4) Smoke de exclusão de conta/cron. 5) Apagar a chave antiga | Sem downtime: as duas valem até o passo 5. Vazou? Faça já o passo 5 após o 3 |
| Chaves legadas / JWT | Desligar `anon`/`service_role` legados; JWT signing keys: "Migrate JWT secret" → "Rotate keys" → após ≥ 1 h 15 min revogar o segredo legado (SR-IN-03/51) | Tokens não expirados continuam válidos até expirar; ninguém é deslogado |
| `CRON_SECRET` | Gerar ≥ 32 caracteres aleatórios → atualizar em Production → redeploy. A Vercel passa a enviar o novo `Authorization: Bearer` | Uma execução diária pode falhar com 401 se coincidir com o deploy (sem retry; idempotente) |
| VAPID (`VAPID_PRIVATE_KEY` + `NEXT_PUBLIC_VAPID_PUBLIC_KEY`) | Gerar novo par (`pnpm dlx web-push@3.6.7 generate-vapid-keys --json`) → atualizar as duas variáveis → redeploy → apagar `push_subscriptions` (inscrições presas à chave antiga) → o app pede nova inscrição ao aluno na próxima visita | Lembretes param até cada aluno reabrir o app |
| `ANTHROPIC_API_KEY` | Criar chave nova no workspace dedicado → atualizar em Production → redeploy → revogar a antiga no Console | Só quando a IA estiver ligada |
| Senha do Postgres | Reset em Database Settings → atualizar no gerenciador e no script de backup | O app não usa conexão direta |
| Tokens de plataforma (se surgirem) | Revogar no provedor → criar com escopo mínimo e expiração → atualizar onde for usado | SR-IN-60: evitar no MVP |

Segredo detectado em commit, log ou print: rotacionar **antes** de limpar o histórico. Limpar não desfaz a exposição.

### 9.10 Fontes (consultadas em 2026-10-29)

- pnpm: https://pnpm.io/settings · https://pnpm.io/settings/build · https://pnpm.io/settings/dependency-resolution · https://pnpm.io/settings/cli · https://pnpm.io/cli/audit
- GitHub Dependabot (`cooldown`, `groups`): https://docs.github.com/en/code-security/dependabot/dependabot-version-updates/configuration-options-for-the-dependabot.yml-file
- gitleaks-action (licença): https://github.com/gitleaks/gitleaks-action
- Advisory Next.js CVE-2025-66478: https://nextjs.org/blog/CVE-2025-66478
- Supabase CLI: https://supabase.com/docs/reference/cli/supabase-db-lint (lista o `db advisors`) e `--help` local da 2.122.0
- Supabase API keys / signing keys / backups: https://supabase.com/docs/guides/api/api-keys · https://supabase.com/docs/guides/auth/signing-keys · https://supabase.com/docs/guides/platform/backups
- Vercel env e cron: https://vercel.com/docs/environment-variables/sensitive-environment-variables · https://vercel.com/docs/cron-jobs/manage-cron-jobs
- Tags e digests: `git ls-remote` nos repositórios oficiais e `docker buildx imagetools inspect` (evidências `shas-actions.txt`, `imagens-docker.txt`).

## 10. Riscos residuais e decisões para o usuário

| ID | Tema | Situação / risco | Recomendação | Decide |
|---|---|---|---|---|
| D-01 | CAPTCHA no Auth (amplia escopo) | Sem CAPTCHA, bots criam contas para spam/golpe no chat e força bruta de convites (T-AUT-01). Turnstile é gratuito e nativo no Supabase, mas acrescenta um terceiro (Cloudflare) que trata IP/sinais do navegador e vale para login também | **Must** antes de abrir o cadastro (SR-FE-11, SR-IN-05); citar na Política | usuário/techlead |
| D-02 | MFA TOTP obrigatória do admin (plano: Should) | Tomada da conta admin é o pior cenário (T-ADM-04); TOTP é gratuito; custo: o admin usa um app autenticador | **Must** via AAL2 em `is_admin()` e no servidor (SR-DA-16, SR-FE-08) | usuário |
| D-03 | Tamanho mínimo de senha | Plano: 8. NIST SP 800-63B-4 exige 15 quando a senha é fator único (8 só com MFA); o Free não tem proteção contra senha vazada | Manter 8 para alunos + bloqueio de senhas comuns/HIBP (SR-FE-12, Should) e MFA no admin; alternativa mais forte: 12 | usuário |
| D-04 | Bloquear dados de contato no chat (amplia escopo) | Golpes com PIX/WhatsApp/links (T-CHAT-07) e exposição de dados pessoais entre desconhecidos; falsos positivos possíveis | **Should** (SR-DA-32); o chat é para praticar inglês | usuário |
| D-05 | Limite de DMs e preferência "quem pode me mandar DM" (amplia escopo) | DM em massa por bots (T-CHAT-09) | Limite 10 novas DMs/dia = Must (SR-DA-34); preferência (todos/só turma/ninguém) = Should para backlog | usuário |
| D-06 | Exportação self-service de dados (amplia escopo) | Art. 18 II/V pode ser atendido por pedido por e-mail no prazo | Should (SR-FE-31); no MVP, pedido ao canal do controlador | usuário |
| D-07 | SMTP próprio e domínio | SMTP embutido não entrega para alunos: bloqueia o lançamento; o provedor gratuito mais simples exige domínio (custo anual) — ver `docs/infra/vercel-supabase.md` | Decidir na Onda 5 junto com o domínio (SR-IN-04) | usuário |
| D-08 | Prazos de retenção não fixados no plano | Denúncias, bans, auditoria, `content_reports`, logs do Auth, backups, contas inativas | Aprovar as propostas de `lgpd.md` §3 | usuário |
| D-09 | ECA Digital (Lei 15.211/2025, vigente desde 17/03/2026) | App gamificado com chat entre desconhecidos pode ser considerado de "acesso provável" por adolescentes; a lei exige, entre outros, restrição de comunicação com menores por usuários não autorizados. Público declarado é 18+ | Termos 18+, declaração no cadastro (SR-FE-29), comunicação sem apelo a menores; **validação jurídica**; se houver dúvida, limitar DM a colegas de turma | usuário (jurídico) |
| D-10 | Marco Civil, art. 15 (guarda de registros de acesso por 6 meses) | Obriga provedor de aplicação **pessoa jurídica** com fins econômicos; aplicabilidade depende de quem opera o app (pessoa física, gratuito) | Confirmar com assessoria; se aplicável, reter IP/data/hora do Auth por 6 meses (SR-IN-08) | usuário (jurídico) |
| D-11 | Agente de pequeno porte e encarregado | Res. CD/ANPD 2/2022: dispensa de encarregado, mas exige canal de comunicação com o titular; não vale para tratamento de alto risco | Publicar e-mail de contato do controlador; confirmar enquadramento | usuário (jurídico) |
| D-12 | Transferência internacional | Vercel (EUA), serviços de push (Google, Apple, Mozilla, Microsoft), provedor SMTP, Cloudflare (se D-01), Anthropic (se IA). Mecanismo (cláusulas-padrão da Res. CD/ANPD 19/2024 nos contratos dos fornecedores) **não confirmado** | Verificar os DPAs dos fornecedores e citar na Política | usuário (jurídico) |
| D-13 | Evasão de ban | Banido exclui a conta e recria com o mesmo e-mail (o ban some com a conta) | Aceitar no MVP; alternativa: guardar HMAC do e-mail banido por 6 meses em `private` (legítimo interesse) | usuário |
| D-14 | Contas inativas | Plano não define | Proposta: aviso por e-mail após 24 meses sem login e exclusão 30 dias depois (exige SMTP) | usuário |
| D-15 | Gravar logs do Auth no banco | `auth.audit_log_entries` guarda IP/UA; o Free retém logs externos por pouco tempo (auditoria do Auth: 1 h na página de preços) | Manter gravação no banco com expurgo em 180 dias (depende de D-10) | usuário |
| D-16 | Ativação da IA (futuro) | Custo, transferência internacional (EUA), prompt injection residual | Checklist antes de ligar: SR-IN-11, SR-FE-23..25, aviso na Política | usuário |
| D-17 | Sessões sem expiração por inatividade | Time-box e timeout de inatividade só no Pro | Aceitar (risco Médio residual, T-AUT-13); reavaliar no upgrade para Pro | usuário |
| D-18 | Proteção contra senhas vazadas nativa | Só no Pro | Aceitar com a compensação de D-03 | usuário |
| D-19 | Visibilidade do repositório no GitHub | Público: secret scanning gratuito, mas código e histórico expostos. Privado no Free: sem proteção de branch nem push protection do repositório (T-PLT-14, T-SC-10) | Decidir antes da Onda 5; se privado, adotar a compensação de SR-IN-44/SR-IN-45 (gitleaks no CI, merge só com checks verdes, auditoria mensal) | usuário |
| D-20 | CSP com `'unsafe-inline'` em `script-src` nas 4 páginas estáticas (SSG) e em `style-src` em todas | Mantém o SSG/CDN da landing (ADR-005, LCP < 2,0 s). Na PoC, um `onerror` injetado numa página estática executou: o controle é não haver conteúdo de usuário nelas (SR-FE-53). Residual Baixo (T-HDR-02) | Aceitar; alternativa: landing dinâmica com nonce (perde CDN e LCP) | techlead |
| D-21 | Staging como 2º projeto Supabase Free | Ocupa o limite de 2 projetos ativos do Free e pausa por inatividade; sem ele, previews usariam o banco de produção (T-PLT-02) | Adotar (SR-IN-47) na Onda 5 | usuário |

**Riscos residuais Médio** (aceite necessário): T-AUT-01, T-AUT-02, T-AUT-04, T-AUT-13, T-XP-04, T-CHAT-06, T-CHAT-07, T-CHAT-09, T-ADM-04, T-IA-03, T-SC-01, T-SC-02, T-SC-04, T-SC-08, T-SC-10, T-PLT-09, T-PLT-10. Nenhuma ameaça fica com risco residual Alto ou Crítico se os requisitos Must forem implementados.

## 11. Referências

Consultadas em 2026-10-29.
- Supabase — API keys: https://supabase.com/docs/guides/api/api-keys
- Supabase — Server-side auth Next.js: https://supabase.com/docs/guides/auth/server-side/nextjs
- Supabase — SSR advanced guide (cookies, HttpOnly, cache): https://supabase.com/docs/guides/auth/server-side/advanced-guide
- Supabase — `getClaims`: https://supabase.com/docs/reference/javascript/auth-getclaims
- Supabase — Auth rate limits: https://supabase.com/docs/guides/auth/rate-limits
- Supabase — SMTP: https://supabase.com/docs/guides/auth/auth-smtp
- Supabase — Password security: https://supabase.com/docs/guides/auth/password-security
- Supabase — CAPTCHA: https://supabase.com/docs/guides/auth/auth-captcha
- Supabase — MFA e AAL: https://supabase.com/docs/guides/auth/auth-mfa · TOTP: https://supabase.com/docs/guides/auth/auth-mfa/totp
- Supabase — Sessions: https://supabase.com/docs/guides/auth/sessions · signOut: https://supabase.com/docs/reference/javascript/auth-signout
- Supabase — JWT signing keys: https://supabase.com/docs/guides/auth/signing-keys
- Supabase — Redirect URLs: https://supabase.com/docs/guides/auth/redirect-urls
- Supabase — Managing user data: https://supabase.com/docs/guides/auth/managing-user-data
- Supabase — Admin `updateUserById`/`deleteUser`: https://supabase.com/docs/reference/javascript/auth-admin-updateuserbyid · https://supabase.com/docs/reference/javascript/auth-admin-deleteuser
- Supabase — Auth audit logs: https://supabase.com/docs/guides/auth/audit-logs
- Supabase — RLS: https://supabase.com/docs/guides/database/postgres/row-level-security
- Supabase — Hardening the Data API: https://supabase.com/docs/guides/database/hardening-data-api · Securing your API: https://supabase.com/docs/guides/api/securing-your-api
- Supabase — Database advisors (lints): https://supabase.com/docs/guides/database/database-advisors
- Supabase — Realtime Postgres Changes: https://supabase.com/docs/guides/realtime/postgres-changes · Authorization: https://supabase.com/docs/guides/realtime/authorization
- Supabase — pg_graphql desligado por padrão: https://supabase.com/changelog/42180-breaking-change-pg-graphql-no-longer-enabled-automatically-within-approx-3-weeks-from-today
- Supabase — CLI config: https://supabase.com/docs/guides/local-development/cli/config · Backups: https://supabase.com/docs/guides/platform/backups · Preços: https://supabase.com/pricing · Cron: https://supabase.com/docs/guides/cron
- Next.js — Data security: https://nextjs.org/docs/app/guides/data-security
- GitHub Advisory — CVE-2025-29927 (GHSA-f82v-jwr5-mffw): https://github.com/advisories/GHSA-f82v-jwr5-mffw
- Vercel — Cron jobs (CRON_SECRET, Hobby, idempotência): https://vercel.com/docs/cron-jobs/manage-cron-jobs · Runtime logs: https://vercel.com/docs/logs/runtime
- WebKit — Web Push (allow `*.push.apple.com`): https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/
- Mozilla autopush (host `updates.push.services.mozilla.com`): https://mozilla-services.github.io/autopush-rs/http.html — host de FCM (`fcm.googleapis.com`) e WNS (`*.notify.windows.com`) **não confirmados em documentação oficial**; fonte comunitária: https://pushpad.xyz/blog/what-are-the-browser-push-services/
- Anthropic — Workspaces e spend limits: https://platform.claude.com/docs/en/manage-claude/workspaces
- OWASP ASVS 5.0 (capítulos V1–V17): https://github.com/OWASP/ASVS/tree/master/5.0/en
- NIST SP 800-63B-4: https://pages.nist.gov/800-63-4/sp800-63b.html
- LGPD (Lei 13.709/2018): https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm
- Marco Civil (Lei 12.965/2014): https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2014/lei/l12965.htm
- ECA Digital (Lei 15.211/2025): https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/lei/L15211.htm
- Res. CD/ANPD 2/2022: https://www.gov.br/anpd/pt-br/acesso-a-informacao/institucional/atos-normativos/regulamentacoes_anpd/resolucao-cd-anpd-no-2-de-27-de-janeiro-de-2022
- Res. CD/ANPD 15/2024: https://bibliotecadigital.mj.gov.br/bitstream/1/12879/2/RES_ANPD_2024_15.html
- Res. CD/ANPD 19/2024: https://www.gov.br/anpd/pt-br/acesso-a-informacao/institucional/atos-normativos/regulamentacoes_anpd/resolucao-cd-anpd-no-19-de-23-de-agosto-de-2024
