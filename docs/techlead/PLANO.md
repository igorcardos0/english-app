# PLANO — BitEnglish (PWA)

| Versão | Data | Status | Responsável |
|---|---|---|---|
| 1.1 | 2026-10-29 | Aprovado — em execução (Onda 0) | techlead |

## Changelog
- 1.2 — 2026-11-01: usuário autorizou execução autônoma até o fim. Decisões pendentes tomadas pelo techlead em `docs/techlead/decisoes-autonomas.md` (D-A1 a D-A14): modo enxuto nas ondas 1–3, confirmação de e-mail desligada, MFA obrigatório no admin, sem CAPTCHA, commits locais por onda, sem push/deploy/contas.
- 1.1 — plano aprovado pelo usuário. Ajuste de ownership na Onda 0: `supabase/**` (inclusive `config.toml`) é do lead-dados; o lead-infra adiciona a CLI `supabase` como devDependency e os scripts `db:*`. Na Onda 0 só o lead-infra edita `package.json`/lockfile; os demais usam `pnpm dlx` e listam dependências no relatório.
- 1.0 — versão inicial a partir do questionário (`docs/techlead/questionario.md`, 23 perguntas). Mudanças de escopo pedidas pelo usuário durante o questionário: Teacher Mode removido; **todo recurso de voz/áudio removido**; Estudar passa a ser jogado por mini-jogos; novo chat entre alunos; tutor de IA preparado mas exibido como "Em breve"; diretriz de simplicidade ("é só um Next.js com PWA, Vercel e Supabase").

---

## 1. Resumo executivo
BitEnglish é um PWA mobile-first e **gratuito** para adultos brasileiros aprenderem vocabulário de inglês "um bit por dia",
jogando mini-jogos em pixel art (memória, caça-palavras, forca, palavras cruzadas e mais 8), com XP, sequência de dias,
conquistas, ranking de pessoas e turmas e um chat em inglês entre alunos. O dono administra pessoas, turmas, conteúdo e
moderação numa área admin dentro do mesmo app. A stack é deliberadamente enxuta e de custo zero: **um único app Next.js
full-stack na Vercel + Supabase** (Postgres com RLS, Auth, Realtime). O conteúdo inicial (~600 palavras, A1→B1) é gerado
por IA durante o desenvolvimento; o tutor de IA (Claude) fica integrado atrás de uma flag e aparece como "Em breve".
Execução em 6 ondas (0–5) com 5 leads: design, dados, infra, frontend, QA e segurança.

## 2. Contexto e objetivos
- **Problema:** adultos iniciantes desistem do inglês por falta de constância; precisam de prática curta, divertida e diária.
- **Objetivo nº 1:** gerar hábito diário de estudo e validar o produto **sem custo** antes de pensar em monetização.
- **Métricas de sucesso (90 dias após o lançamento — metas propostas, ver premissas):**
  - ≥ 300 alunos cadastrados;
  - retenção D7 ≥ 25 % e D30 ≥ 12 %;
  - ≥ 30 % dos alunos ativos com sequência ≥ 7 dias;
  - mediana ≥ 8 min de jogo por dia ativo;
  - custo de infraestrutura R$ 0/mês.

## 3. Público e jornadas principais
| Persona | Objetivo | Jornada crítica |
|---|---|---|
| Aluno adulto iniciante (estuda sozinho) | Aprender vocabulário com constância | Landing → "Começar grátis" → cadastro → onboarding (meta diária) → Início → "Continuar" → 3 jogos da etapa → XP, sequência e conquista → Ranking |
| Aluno em turma | Estudar e competir com a turma | Cadastro → digita código da turma (ex.: `RAIO-7K2`) → ranking da turma → chat da turma |
| Admin (o dono) | Organizar pessoas, turmas, conteúdo e moderação | Login (mesma tela) → Perfil → Configurações → **Admin** → criar turma, mover alunos, tratar denúncias, despublicar conteúdo, configurar temporada |

## 4. Escopo
**MVP (dentro)**
- Landing de divulgação + Termos e Privacidade.
- Cadastro/login por e-mail e senha; onboarding (nome, avatar, meta diária, código de turma opcional, instalar PWA, ativar lembrete).
- Início, Estudar (trilha níveis → etapas), Revisão espaçada, Jogos (hub com 12 jogos), Ranking, Chat, Perfil/Configurações.
- 12 mini-jogos sobre as palavras de cada etapa (9 escolhidos pelo usuário + 3 sugeridos — ver RF-06).
- Gamificação: XP, níveis, sequência com protetor, 5 vidas por partida, meta diária em minutos, 10 conquistas, emblemas de turma, efeitos Lottie.
- Turmas por código de convite; ranking de pessoas e turmas (semana/mês/temporada; soma/média).
- Chat entre alunos: sala geral, sala da turma e mensagens privadas, com moderação completa.
- Área admin: Pessoas, Turmas, Conteúdo, Moderação, Configurações, Auditoria.
- Tutor de IA com selo **"Em breve"** (integração Claude pronta, desligada por flag).
- PWA instalável, push diário de sequência, página offline "precisa de internet".
- LGPD básico: termos, privacidade, exclusão da própria conta.

**Fora do MVP**
- Qualquer voz/áudio: Teacher Mode, ditado, listening, pronúncia, leitura em voz alta, microfone.
- Pagamento/assinatura/Premium; papel de professor; app nas lojas; conteúdo disponível offline; interface em outros idiomas; upload de foto de perfil.

**Futuro (backlog)**
- Ativar o tutor de IA (Claude) com limite diário; "Gerar com IA" no admin para novas etapas.
- Duelo 1×1 em tempo real; ligas semanais; Premium; papel professor; distribuição na Play Store (TWA).

## 5. Requisitos funcionais
| ID | Requisito | Prioridade | Área |
|---|---|---|---|
| RF-01 | Landing: hero "Inglês de verdade, um bit por dia.", Como funciona (3 passos), vitrine de jogos, turmas e ranking, FAQ, CTA "Começar grátis", rodapé com Termos/Privacidade. Sem menção a Premium/trial nem a voz. | Must | FE |
| RF-02 | Cadastro e login por e-mail + senha (confirmação de e-mail, recuperação de senha, sair). | Must | FE · DA |
| RF-03 | Onboarding: nome de exibição, avatar (lista pixel pronta), meta diária 5/10/15 min, código de turma opcional, convite para instalar o PWA e ativar o lembrete. | Must | FE |
| RF-04 | Início: saudação, sequência, "Continuar: Nível N · Etapa M" com progresso, anel da meta do dia, card "revisões pendentes", card da turma (posição e XP da semana), atalho para o chat. | Must | FE |
| RF-05 | Estudar: trilha de níveis (A1→B1) com 12 etapas cada; cada etapa tem 10 palavras e é concluída jogando 3 jogos sorteados entre os compatíveis; etapas desbloqueiam em sequência. | Must | FE · DA |
| RF-06 | Jogos (sobre as palavras da etapa ou da revisão): **Must** — Jogo da memória, Caça-palavras, Forca, Palavra embaralhada, Ligar pares, Quiz relâmpago, Complete a frase, Imagem → palavra, Palavras cruzadas. **Should** (sugeridos) — Ordene a frase, Verdadeiro ou falso, Digite a tradução. Jogo livre no hub Jogos usa etapas já desbloqueadas. | Must/Should | FE |
| RF-07 | Revisão espaçada (Leitner, 5 caixas: 1, 2, 4, 7 e 15 dias) das palavras vistas; sessão de revisão jogada em Quiz relâmpago ou Ligar pares. | Must | FE · DA |
| RF-08 | Gamificação autoritativa no servidor: XP por jogo, níveis, sequência com protetor, 5 vidas por partida, meta diária, combo; regras em `docs/dados/gamificacao.md`. | Must | DA · FE |
| RF-09 | 10 conquistas (first-lesson, streak-7/30-days, words-100/500, perfect-round, class-champion, early-bird, night-owl-mode, fast-talker) com estados bloqueado/desbloqueado e animação ao desbloquear. | Must | DA · FE |
| RF-10 | Ranking: abas Pessoas/Turmas, filtros Semana/Mês/Temporada, Soma de XP/Média por aluno, pódio com emblemas, destaque "sua turma"/"você". | Must | DA · FE |
| RF-11 | Turmas: aluno entra com código de convite (uma turma por aluno); turma tem nome e emblema (8 símbolos × 3 cores). | Must | DA · FE |
| RF-12 | Chat em tempo real: sala geral, sala da turma, mensagens privadas; denunciar mensagem/pessoa, bloquear pessoa, filtro de palavrões (PT/EN), limite de mensagens, aviso fixo "English only". | Must | FE · DA |
| RF-13 | Perfil e Configurações: avatar, nome, meta diária, lembretes, conquistas, estatísticas, sair, **excluir conta**; item **Admin** visível só para admin. | Must | FE |
| RF-14 | Push diário de sequência (opt-in; no iPhone só com o PWA instalado). | Must | FE · IN |
| RF-15 | Admin › Pessoas: buscar, ver progresso, mudar papel, mover de turma, suspender/banir, excluir. | Must | FE · DA |
| RF-16 | Admin › Turmas: criar/editar (nome, emblema), gerar/regenerar código, ver membros, mover alunos em lote, remover da turma. | Must | FE · DA |
| RF-17 | Admin › Conteúdo: navegar níveis/etapas/palavras, editar e (des)publicar; ver erros reportados pelos alunos; botão "Gerar com IA" (ativo só com a chave de IA; caso contrário "Em breve"). | Must | FE · DA |
| RF-18 | Admin › Moderação: fila de denúncias, apagar mensagens, suspender/banir, desfazer. | Must | FE · DA |
| RF-19 | Admin › Configurações: datas da temporada, meta diária padrão, limites do chat, flag do tutor de IA. | Should | FE · DA |
| RF-20 | Admin › Auditoria: registro de toda ação administrativa (quem, o quê, quando, alvo). | Must | DA · FE |
| RF-21 | Tutor de IA: entrada no menu com selo "Em breve"; rota de servidor com Claude pronta atrás de `AI_TUTOR_ENABLED`, com limite diário por aluno e filtro de conteúdo. | Should | FE |
| RF-22 | PWA: manifest, ícones e splash da marca, instalável no Android e iOS, página offline com o mascote dizendo que precisa de internet. | Must | FE |
| RF-23 | LGPD: Termos de uso, Política de privacidade, exclusão da conta com remoção/anonimização dos dados pessoais. | Must | FE · DA · SE |
| RF-24 | Conteúdo inicial: ~600 palavras (5 níveis × 12 etapas × 10 palavras), com tradução, emoji quando houver, frase de exemplo EN/PT, distratores e pista de palavras cruzadas, gerado por IA e validado automaticamente. | Must | DA |
| RF-25 | Aluno pode reportar erro em uma palavra/pergunta dentro do jogo. | Should | FE · DA |

## 6. Requisitos não funcionais
| ID | Categoria | Requisito | Como verificar |
|---|---|---|---|
| RNF-01 | Performance | LCP p75 mobile < 2,5 s (landing < 2,0 s); INP < 200 ms; CLS < 0,1 | Lighthouse CI (perfil mobile) |
| RNF-02 | Qualidade web | Lighthouse mobile ≥ 90 em Performance, Acessibilidade, Boas práticas e SEO; PWA instalável | Lighthouse CI + checagem de manifest/SW |
| RNF-03 | Jogos | Resposta ao toque < 100 ms (lógica 100 % no cliente); conteúdo da etapa em 1 requisição, p95 < 400 ms | Teste de componente + medição no E2E |
| RNF-04 | Chat | Entrega p95 < 1 s; mensagem ≤ 500 caracteres; limite 20 mensagens/min e 300/dia por aluno | E2E com 2 navegadores + teste de RLS/limite |
| RNF-05 | Escala | 1.000 alunos cadastrados, 300 ativos/dia, 100 simultâneos, ≤ 200 conexões Realtime | Estimativa + smoke de carga leve (k6, 100 VUs) |
| RNF-06 | Custo | R$ 0/mês até ~1.000 alunos (Vercel Hobby + Supabase Free); gatilhos de upgrade documentados | Painéis de uso da Vercel e do Supabase |
| RNF-07 | Disponibilidade | Melhor esforço dos planos gratuitos (meta 99,5 %); backup lógico semanal fora do Supabase | Runbook + restauração testada 1× |
| RNF-08 | Segurança | RLS em 100 % das tabelas; OWASP ASVS L2 nos itens aplicáveis; zero achados CRÍTICA/ALTA | pgTAP de RLS + gate de segurança |
| RNF-09 | Acessibilidade | WCAG 2.2 AA; zero violações serious/critical no axe; jogos operáveis por toque e teclado; `prefers-reduced-motion` desliga Lottie e tremidas | axe no Playwright + revisão manual |
| RNF-10 | Compatibilidade | Chrome Android (últimos 2 anos) e Safari iOS 16.4+; push no iOS só instalado | Playwright (Chromium + WebKit, viewport mobile) |

## 7. Arquitetura
```mermaid
flowchart LR
  user[Aluno / Admin no celular] --> pwa[PWA Next.js na Vercel<br/>RSC + Server Actions + Route Handlers]
  pwa -->|consultas e RPCs com RLS| db[(Supabase Postgres)]
  pwa -->|login e-mail/senha| auth[Supabase Auth]
  pwa <-->|WebSocket| rt[Supabase Realtime<br/>chat]
  cron[Vercel Cron diário] --> rem[/api/cron/streak-reminder/] --> wp[Web Push VAPID] --> user
  pwa -. flag AI_TUTOR_ENABLED=false .-> claude[Claude API<br/>tutor e geração]
  pack[content/ pacote gerado por IA<br/>no desenvolvimento] -->|seed / import| db
```
- **Componentes:** app Next.js único (landing estática, app autenticado, área admin, rotas de API e cron); Supabase (Postgres + RLS + funções SQL, Auth, Realtime); Vercel (hospedagem, CDN, Cron); Web Push nativo do navegador; Claude API (desligada).
- **Fluxos principais:**
  1. Jogo: cliente busca a etapa (palavras + metadados) → joga localmente → envia `complete_game_session` (RPC) → o servidor valida limites, grava XP, atualiza sequência, revisão e conquistas → devolve recompensas → o cliente toca o Lottie.
  2. Ranking: views/funções SQL agregam XP diário por aluno e turma no período.
  3. Chat: insert com RLS e trigger de moderação (filtro + rate limit) → Realtime transmite aos participantes.
  4. Lembrete: cron diário → seleciona quem ainda não jogou no dia e tem push ativo → envia Web Push.
- **Integrações externas:** Supabase, Vercel, Web Push (serviços dos navegadores), Claude API (futura), Twemoji (imagens das palavras, CC BY 4.0).

## 8. Stack e decisões
| Camada | Escolha | ADR |
|---|---|---|
| Arquitetura | App único Next.js full-stack, sem monorepo e sem API separada | ADR-001 |
| Hospedagem | Vercel (Hobby) + Supabase (Free), região São Paulo | ADR-002 |
| Banco e acesso | Supabase Postgres, migrations SQL (Supabase CLI), RLS, funções SQL, tipos gerados | ADR-003 |
| Autenticação | Supabase Auth (e-mail + senha) com `@supabase/ssr`; papéis em `profiles.role` | ADR-004 |
| Renderização/PWA | Landing estática; app dinâmico com RSC + componentes cliente nos jogos; service worker próprio (offline + push) | ADR-005 |
| Tempo real | Supabase Realtime para o chat; moderação no banco | ADR-006 |
| Conteúdo e IA | Pacote de conteúdo gerado no desenvolvimento (custo zero) + Claude atrás de flag | ADR-007 |
| Notificações | Web Push (VAPID, biblioteca `web-push`) + Vercel Cron diário | ADR-008 |
| UI | TypeScript strict, Tailwind CSS, componentes próprios em pixel art + primitivas Radix (via shadcn/ui), Pixelify Sans + Nunito (Google Fonts via `next/font`), lottie-web carregado sob demanda | — |
| Formulários/validação | React Hook Form + Zod; env validada com Zod no boot | — |
| Testes | Vitest + Testing Library, pgTAP (`supabase test db`), Playwright + axe, Lighthouse CI, k6 (smoke) | — |
| Versões | Versão estável atual de cada pacote, confirmada com `npm view` na Onda 0 | — |

## 9. Estrutura do repositório e ownership
```
english-app/                      (X:\projects\english-app)
├── src/
│   ├── app/
│   │   ├── (marketing)/          # landing, termos, privacidade
│   │   ├── (auth)/               # entrar, cadastrar, recuperar senha
│   │   ├── (app)/                # inicio, estudar, revisao, jogos, ranking, chat, perfil, onboarding
│   │   ├── admin/                # pessoas, turmas, conteudo, moderacao, configuracoes, auditoria
│   │   ├── api/                  # cron, push, ia (flag)
│   │   ├── manifest.ts
│   │   └── offline/
│   ├── components/  games/  lib/  hooks/
│   └── styles/                   # globals.css + tokens.css (gerado pelo design)
├── public/
│   ├── brand/                    # logo, ícones, emblemas, conquistas, mascote, lottie, avatares
│   ├── icons/                    # ícones PWA
│   └── sw.js
├── design/tokens/                # tokens DTCG + script de build
├── supabase/                     # config.toml, migrations/, seed.sql, tests/ (pgTAP), types/database.ts
├── content/                      # pacote de conteúdo (JSON), schema e validador
├── tests/e2e/   tests/load/
├── docs/{techlead,design,dados,seguranca,qa,infra,frontend}
└── .github/workflows/
```
| Caminho | Dono (ajuste em relação ao PROTOCOLO §12) |
|---|---|
| `src/**` (exceto `src/styles/tokens.css`), `public/sw.js`, `public/icons/**`, `next.config.*`, `lighthouserc.*`, `docs/frontend/**` | lead-frontend (o app inteiro, inclusive rotas de servidor, pois não há API separada) |
| `design/**`, `src/styles/tokens.css`, `public/brand/**`, `docs/design/**` | lead-design |
| `supabase/**`, `content/**`, `docs/dados/**` | lead-dados |
| Configs da raiz (`package.json` scripts, `tsconfig`, ESLint, Prettier, `vitest.config.*`, `playwright.config.*`), `.github/**`, `vercel.json`, `.env.example`, `docs/infra/**` | lead-infra |
| `tests/e2e/**`, `tests/load/**`, `docs/qa/**` | lead-qa |
| `docs/seguranca/**` | lead-seguranca |
| `docs/techlead/**` | techlead |

Dependências: cada lead pode **acrescentar** pacotes de que precisa ao `package.json`; o lead-infra mantém scripts e versões coerentes.

## 10. Contratos entre áreas
| Contrato | Produtor | Consumidores | Onda em que fica pronto |
|---|---|---|---|
| Design tokens (`design/tokens/tokens.json` → `src/styles/tokens.css` + tema Tailwind) | lead-design | frontend | 0 |
| Assets de marca (`public/brand/**`) | lead-design | frontend | 0 |
| Especificação UX/UI (`docs/design/ux/*.md`) | lead-design | frontend, qa | 0 |
| Modelo de dados + RLS + RPCs (`docs/dados/modelo.md`, `supabase/migrations/`, `supabase/types/database.ts`) | lead-dados | frontend, qa, segurança | 0 |
| Regras de gamificação (`docs/dados/gamificacao.md`) | lead-dados | frontend, qa | 0 |
| Formato do conteúdo (`content/schema.json`, `docs/dados/conteudo.md`) | lead-dados | frontend | 0 (pacote completo na 1) |
| Threat model + requisitos (`docs/seguranca/threat-model.md`) | lead-seguranca | todos | 0 |
| Catálogo de env (`docs/infra/env.md` + `.env.example`) | lead-infra | todos | 0 |
| Rotas e renderização (`docs/frontend/rotas.md`) | lead-frontend | infra, qa | 1 |
| Estratégia e relatório de QA (`docs/qa/`) | lead-qa | techlead | 4 |

## 11. Estratégia de escala
- **Carga estimada:** 1.000 alunos em 12 meses; ~300 ativos/dia; pico ~100 simultâneos (noite); ~30 requisições por sessão → ~10 mil requisições/dia; chat ~3 mil mensagens/dia.
- **Cache:** landing estática no CDN da Vercel; conteúdo de etapa com cache por tag, revalidado ao publicar; sem Redis.
- **Autoscaling:** funções serverless da Vercel escalam sozinhas; Supabase Free tem capacidade fixa (suficiente para a carga acima). Não há cluster a configurar.
- **Banco:** índices nas consultas quentes (XP por período, ranking, mensagens por sala); tabela de resumo diário de XP por aluno (`daily_stats`) para o ranking; eventos detalhados de jogo retidos 90 dias; mensagens do chat retidas 180 dias; tudo para caber nos ~500 MB do plano gratuito.
- **Custo por faixa (a confirmar na Onda 0 contra os preços vigentes):**
  - até ~1.000 alunos, uso não comercial: R$ 0/mês;
  - acima disso, ou ao monetizar: Vercel Pro + Supabase Pro (ordem de US$ 45/mês);
  - tutor de IA ligado: custo por mensagem do Claude, estimado antes de ativar e limitado por aluno/dia.

## 12. Segurança e LGPD
- **Dados pessoais:**
  - e-mail, nome de exibição, avatar escolhido de uma lista (sem foto), progresso e XP;
  - mensagens do chat, denúncias e bloqueios;
  - assinatura de push e logs técnicos.
- **Base legal:** execução do serviço (conta e progresso); legítimo interesse (moderação, segurança e auditoria); consentimento (push).
- **Retenção:** enquanto a conta existir. Chat por 180 dias. Ao excluir a conta, o perfil e as assinaturas de push são apagados e as mensagens ficam anonimizadas como "usuário removido". A auditoria guarda só o id.
- **Autenticação:** Supabase Auth (e-mail + senha, confirmação, senha mínima de 8 caracteres, limitação nativa de tentativas). MFA TOTP para o admin (Should).
- **Autorização:** RLS em todas as tabelas; `is_admin()` (SECURITY DEFINER) checado no banco e no servidor; a chave secreta do Supabase (`SUPABASE_SECRET_KEY`, antiga `service_role`) só no servidor, nunca no cliente; área `/admin` bloqueada no servidor (middleware + checagem na rota).
- **Ameaças principais e mitigação** (detalhe no threat model):

  | Ameaça | Mitigação |
  |---|---|
  | IDOR por falha de RLS | Testes pgTAP por tabela e papel |
  | XP forjado pelo cliente | RPC valida duração mínima, acertos ≤ itens, XP máximo por jogo e teto diário |
  | Assédio, spam ou golpes no chat | Filtro, rate limit, bloqueio, denúncia e banimento; links desativados nas mensagens |
  | XSS no chat | Só texto puro renderizado pelo React; CSP estrita |
  | Força bruta em código de convite | Códigos de 7 caracteres + limite de tentativas |
  | Vazamento de chave de IA | Variável só no servidor; recurso desligado por padrão |
  | Tomada da conta admin | Senha forte, MFA (Should), auditoria |

## 13. Estratégia de qualidade
- **Unitários (Vitest):**
  - geradores dos jogos (caça-palavras, cruzadas, embaralhada, forca, distratores do quiz);
  - estado de vidas e combo;
  - regras de Leitner.
- **Banco (pgTAP):** RLS de cada tabela por papel (anônimo, aluno, outro aluno, admin); RPCs de XP, sequência, conquistas, ranking e join por código; triggers de moderação.
- **E2E (Playwright, Chromium e WebKit em viewport mobile), fluxos críticos:**
  1. cadastro → onboarding → concluir uma etapa → XP e sequência;
  2. entrar em turma por código → ranking da turma;
  3. chat geral e da turma em 2 contas → denunciar e bloquear;
  4. admin cria turma, move aluno, apaga mensagem e bane → registro na auditoria;
  5. excluir a própria conta;
  6. página offline.
- **Acessibilidade e performance:** axe nas páginas principais; Lighthouse CI na landing, no Início e num jogo; smoke de carga k6 (100 VUs) antes do lançamento.
- **Gates que bloqueiam a entrega:**
  - achado CRÍTICA ou ALTA de QA ou segurança;
  - E2E crítico falhando;
  - Lighthouse < 90;
  - tabela sem RLS.

## 14. Ondas de execução
| Onda | Objetivo | Tarefas | Leads | Depende de |
|---|---|---|---|---|
| 0 | Fundação: scaffold e CI, tokens/assets/UX, modelo de dados e RLS, threat model | O0-IN-01 · O0-DS-01 · O0-DA-01 · O0-SE-01 | infra · design · dados · segurança (paralelo) | — |
| 1 | Casca do app + pacote de conteúdo | O1-FE-01 · O1-DA-02 | frontend · dados (paralelo) | Onda 0 |
| 2 | Estudar, 12 jogos, revisão e gamificação | O2-FE-02 | frontend | Onda 1 |
| 3 | Social, admin, notificações e IA "Em breve" | O3-FE-03 | frontend | Onda 2 |
| 4 | Gates de qualidade + correções | O4-QA-01 · O4-SE-02 (+ CORRECAO aos donos) | qa · segurança (paralelo) | Onda 3 |
| 5 | Produção (com sua autorização) | O5-IN-02 · O5-QA-02 | infra · qa | Onda 4 |

## 15. Tarefas detalhadas

### O0-IN-01 — Fundação do repositório e CI
- Lead: lead-infra | Tipo: IMPLEMENTACAO
- **Objetivo:** app Next.js único pronto para desenvolver e verificar, sem nenhuma feature.
- **Entregáveis:**
  - scaffold Next.js (App Router, TS strict, Tailwind, ESLint, Prettier) com pnpm;
  - Vitest e Playwright configurados com 1 teste de exemplo cada;
  - CLI `supabase` como devDependency + scripts `db:*` (o `supabase/config.toml` é do lead-dados);
  - validação de env com Zod, `.env.example` e `docs/infra/env.md`;
  - GitHub Actions: install → lint → typecheck → test → build;
  - `docs/infra/vercel-supabase.md` (como criar os projetos gratuitos, região São Paulo, limites do plano gratuito confirmados).
- **Critérios de aceite:**
  - [ ] `pnpm install && pnpm lint && pnpm typecheck && pnpm test && pnpm build` passam limpos;
  - [ ] `pnpm test:e2e` roda o exemplo;
  - [ ] env inválida derruba o boot com mensagem clara;
  - [ ] versões confirmadas com `npm view`.
- **Escopo de arquivos:** configs da raiz, `.github/**`, `docs/infra/**`, `src/app/layout.tsx` e `src/app/page.tsx` mínimos (o frontend substitui depois).
- **Depende de:** —

### O0-DS-01 — Tokens, assets e especificação UX
- Lead: lead-design | Tipo: ESPECIFICACAO
- **Objetivo:** tudo que o frontend precisa para construir fiel ao briefing, já sem voz e sem Premium.
- **Entregáveis:**
  - `design/tokens/tokens.json` (DTCG: paleta de 8 cores, tipografia Pixelify Sans/Nunito, raio 16, sombra pixel 2 px, espaçamentos, temas claro e escuro) e build para `src/styles/tokens.css` + tema Tailwind;
  - `public/brand/**` importado de `C:\Users\igord\Desktop\icons-app-english`: logo SVG, ícones de navegação/gamificação/jogos, emblemas, 10 conquistas, mascote, Lottie e ícones PWA;
  - 12 avatares pixel novos;
  - ícone de cada um dos 12 jogos (reaproveitar os existentes e criar os faltantes);
  - `docs/design/ux/*.md` com fluxos e estados (vazio, carregando, erro, sucesso) de todas as telas: landing, auth, onboarding, Início, Estudar, etapa e resultado, os 12 jogos, revisão, ranking, chat (salas, DM, denúncia, bloqueio), perfil, configurações, admin (6 seções), "Em breve" e offline;
  - `docs/design/brand-guide.md` com as regras de uso.
- **Critérios de aceite:**
  - [ ] contrastes AA verificados (lista no doc);
  - [ ] nenhum elemento de voz/microfone/Teacher Mode e nenhuma menção a Premium;
  - [ ] todos os SVG passam pelo SVGO;
  - [ ] build de tokens gera o CSS sem erro.
- **Escopo de arquivos:** `design/**`, `src/styles/tokens.css`, `public/brand/**`, `docs/design/**`.
- **Depende de:** —

### O0-DA-01 — Modelo de dados, RLS e regras de gamificação
- Lead: lead-dados | Tipo: ESPECIFICACAO + IMPLEMENTACAO
- **Objetivo:** banco completo e seguro para todo o MVP.
- **Entregáveis:**
  - `docs/dados/modelo.md` com ERD Mermaid, classificação LGPD e retenção;
  - migrations para as tabelas:
    - `profiles`, `classes`, `class_members`;
    - `levels`, `stages`, `words`, `stage_words`, `sentences`;
    - `game_sessions`, `daily_stats`, `word_progress` (Leitner);
    - `achievements`, `user_achievements`, `streaks`;
    - `chat_rooms`, `chat_members`, `messages`, `blocks`, `reports`, `bans`;
    - `push_subscriptions`, `content_reports`, `settings`, `audit_log`;
  - RLS em todas as tabelas;
  - funções/RPCs: `complete_game_session`, `join_class_by_code`, `get_ranking`, `due_reviews`, `delete_my_account` e helpers de moderação;
  - triggers de rate limit e filtro;
  - `docs/dados/gamificacao.md` com as regras (premissas da seção 19);
  - `content/schema.json` e `docs/dados/conteudo.md`;
  - testes pgTAP;
  - `supabase/types/database.ts` gerado;
  - seed mínimo (2 níveis de exemplo + usuário admin de desenvolvimento).
- **Critérios de aceite:**
  - [ ] `supabase db reset` aplica tudo do zero;
  - [ ] `supabase test db` passa, cobrindo cada tabela × papel;
  - [ ] nenhuma tabela sem RLS (consulta de verificação no relatório);
  - [ ] `EXPLAIN` das consultas de ranking e mensagens usando índice.
- **Escopo de arquivos:** `supabase/**`, `content/schema.json`, `docs/dados/**`.
- **Depende de:** —

### O0-SE-01 — Threat model e requisitos de segurança
- Lead: lead-seguranca | Tipo: ESPECIFICACAO
- **Objetivo:** requisitos de segurança e LGPD que guiam dados e frontend.
- **Entregáveis:** `docs/seguranca/threat-model.md` (STRIDE de auth, RLS/IDOR, gamificação forjada, chat/assédio, admin, push, chave de IA, cabeçalhos/CSP, LGPD/exclusão), com uma seção de requisitos numerados por área.
- **Critérios de aceite:**
  - [ ] cada ameaça tem mitigação e dono;
  - [ ] requisitos testáveis (cada um aponta como verificar);
  - [ ] LGPD com mapa de dados e retenção.
- **Escopo de arquivos:** `docs/seguranca/**`.
- **Depende de:** —

### O1-FE-01 — Casca do app, landing, auth e PWA
- Lead: lead-frontend | Tipo: IMPLEMENTACAO
- **Objetivo:** app navegável com login, layout da marca e PWA instalável.
- **Entregáveis:**
  - landing (RF-01) + Termos/Privacidade (texto-base);
  - auth com `@supabase/ssr` e middleware de sessão (RF-02);
  - onboarding (RF-03);
  - layout com navegação inferior (Início, Estudar, Jogos, Ranking, Perfil) e páginas vazias com estado;
  - Perfil/Configurações básico com exclusão de conta (RF-13 parcial, RF-23);
  - guarda `/admin` por papel;
  - manifest, ícones, service worker com página offline (RF-22);
  - `docs/frontend/rotas.md`.
- **Critérios de aceite:**
  - [ ] Lighthouse mobile da landing com Performance ≥ 95 e o resto ≥ 90;
  - [ ] PWA instalável (Chrome) e offline mostra a página do mascote;
  - [ ] aluno não acessa `/admin` (servidor responde 404/redirect);
  - [ ] lint, typecheck, test e build limpos.
- **Escopo de arquivos:** `src/**` (exceto `tokens.css`), `public/sw.js`, `public/icons/**`, `next.config.*`, `docs/frontend/**`.
- **Depende de:** O0-IN-01, O0-DS-01, O0-DA-01, O0-SE-01.

### O1-DA-02 — Pacote de conteúdo gerado por IA
- Lead: lead-dados | Tipo: IMPLEMENTACAO
- **Objetivo:** ~600 palavras prontas para jogar, sem revisão humana, mas com validação automática forte.
- **Entregáveis:**
  - `content/levels/*.json`: 5 níveis × 12 etapas × 10 palavras com EN, PT, classe gramatical, emoji Twemoji quando houver, frase de exemplo EN + tradução, 3 distratores e pista de cruzadas;
  - 5 frases por etapa para Ordene/Complete;
  - validador `content/validate.ts`: schema, duplicidade, nível progressivo, tamanho de palavra por jogo, lista de palavrões, checagem de coerência EN↔PT por segunda passada;
  - importador para o seed;
  - relatório de cobertura (quantas palavras servem para cada jogo).
- **Critérios de aceite:**
  - [ ] validador 100 % verde;
  - [ ] cada etapa tem ≥ 6 palavras aptas para caça-palavras/cruzadas e ≥ 4 com emoji;
  - [ ] `supabase db reset` carrega o pacote completo.
- **Escopo de arquivos:** `content/**`, `supabase/seed.sql`, `docs/dados/conteudo.md`.
- **Depende de:** O0-DA-01.

### O2-FE-02 — Estudar, 12 jogos, revisão e gamificação
- Lead: lead-frontend | Tipo: IMPLEMENTACAO
- **Objetivo:** o coração do app — aprender jogando com recompensas.
- **Entregáveis:**
  - motor comum de jogo (carregar etapa, vidas, combo, cronômetro, fim de partida, envio para `complete_game_session`);
  - os 12 jogos de RF-06;
  - trilha Estudar e fluxo da etapa com 3 jogos e tela de resultado (RF-05);
  - revisão espaçada (RF-07);
  - Início completo (RF-04);
  - XP, sequência, meta diária, conquistas e efeitos Lottie com `prefers-reduced-motion` (RF-08, RF-09);
  - reportar erro de conteúdo (RF-25);
  - testes unitários dos geradores.
- **Critérios de aceite:**
  - [ ] cada jogo jogável do início ao fim por toque e teclado;
  - [ ] cobertura ≥ 80 % em `src/games/**/logic`;
  - [ ] XP e sequência conferem com as regras de `gamificacao.md` em teste de integração local;
  - [ ] axe sem serious/critical.
- **Escopo de arquivos:** `src/**` (exceto `tokens.css`).
- **Depende de:** O1-FE-01, O1-DA-02.

### O3-FE-03 — Ranking, turmas, chat, admin, push e IA "Em breve"
- Lead: lead-frontend | Tipo: IMPLEMENTACAO
- **Objetivo:** o lado social e a administração.
- **Entregáveis:**
  - Ranking (RF-10) e entrada em turma por código (RF-11);
  - chat em 3 tipos de sala com Realtime e moderação (RF-12);
  - área admin completa (RF-15 a RF-20);
  - push diário com cron e rota protegida (RF-14);
  - tela do tutor com "Em breve" e rota Claude atrás de flag, com limite (RF-21);
  - conquistas social (fast-talker, class-champion) integradas.
- **Critérios de aceite:**
  - [ ] mensagem chega em < 1 s entre 2 sessões;
  - [ ] palavrão é bloqueado;
  - [ ] usuário bloqueado não envia DM;
  - [ ] toda ação admin aparece na auditoria;
  - [ ] rota de cron recusa chamada sem segredo;
  - [ ] com `AI_TUTOR_ENABLED=false` nenhuma chamada sai para a API de IA.
- **Escopo de arquivos:** `src/**` (exceto `tokens.css`), `vercel.json` (só o bloco `crons`, combinado com o lead-infra).
- **Depende de:** O2-FE-02.

### O4-QA-01 — Gate de QA
- Lead: lead-qa | Tipo: REVISAO
- **Objetivo:** provar que os fluxos críticos e os NFRs de qualidade se sustentam.
- **Entregáveis:**
  - `tests/e2e/**` com os 6 fluxos da seção 13 (Chromium + WebKit mobile);
  - axe;
  - Lighthouse CI;
  - auditoria de cobertura;
  - `docs/qa/relatorio-<data>.md` com achados por severidade.
- **Critérios de aceite:**
  - [ ] suíte E2E verde ou achados registrados com reprodução;
  - [ ] relatório com severidade, dono, arquivo e correção sugerida.
- **Escopo de arquivos:** `tests/**`, `docs/qa/**`.
- **Depende de:** O3-FE-03.

### O4-SE-02 — Gate de segurança
- Lead: lead-seguranca | Tipo: REVISAO
- **Objetivo:** nenhum achado CRÍTICA/ALTA em produção.
- **Entregáveis:**
  - revisão de RLS e RPCs, cabeçalhos/CSP, segredos (gitleaks), dependências (`pnpm audit`/OSV) e abuso do chat;
  - checagem dos requisitos do threat model;
  - `docs/seguranca/relatorio-<data>.md`.
- **Critérios de aceite:**
  - [ ] cada requisito do threat model marcado como atendido ou não, com evidência;
  - [ ] achados com reprodução.
- **Escopo de arquivos:** `docs/seguranca/**`, configs de scanner.
- **Depende de:** O3-FE-03.

### O5-IN-02 — Produção na Vercel + Supabase
- Lead: lead-infra | Tipo: IMPLEMENTACAO (**só com sua autorização explícita**)
- **Objetivo:** app no ar, gratuito e com operação documentada.
- **Entregáveis:**
  - projeto Supabase (São Paulo) com as migrations aplicadas e o pacote de conteúdo carregado;
  - projeto Vercel ligado ao GitHub, com env e cron;
  - chaves VAPID;
  - promoção do seu usuário a admin;
  - backup lógico semanal;
  - `docs/infra/runbook.md` (deploy, rollback, restauração, gatilhos de upgrade).
- **Critérios de aceite:**
  - [ ] smoke em produção (cadastro, jogo, chat, admin);
  - [ ] restauração do backup testada 1×;
  - [ ] uso dentro dos limites gratuitos.
- **Escopo de arquivos:** `.github/**`, `vercel.json`, `docs/infra/**`.
- **Depende de:** O4 sem CRÍTICA/ALTA abertos.

### O5-QA-02 — Smoke de carga e verificação final
- Lead: lead-qa | Tipo: REVISAO
- **Objetivo:** confirmar RNF-04/05 com tráfego realista.
- **Entregáveis:**
  - `tests/load/smoke.js` (k6, 100 VUs, 5 min, jornada de jogo + chat em staging/preview);
  - relatório.
- **Critérios de aceite:**
  - [ ] p95 das RPCs < 400 ms;
  - [ ] erro < 0,1 %;
  - [ ] Realtime estável com 100 conexões.
- **Escopo de arquivos:** `tests/load/**`, `docs/qa/**`.
- **Depende de:** O5-IN-02 (ambiente de preview).

## 16. Leads não envolvidos
| Lead | Motivo |
|---|---|
| lead-backend | Não há API separada: o Next.js full-stack + funções do Supabase cobrem o servidor (ADR-001). A stack NestJS do lead não se aplica. |
| lead-mobile | Só PWA; sem app nativo nem publicação em loja no MVP. |

## 17. Riscos e mitigação
| Risco | Prob. | Impacto | Mitigação | Dono |
|---|---|---|---|---|
| Limites do plano gratuito: Supabase pausa projeto inativo; Vercel Hobby é para uso não comercial | Média | Médio | Limites confirmados na Onda 0; painel de uso; gatilho de upgrade no runbook antes de monetizar | lead-infra |
| Conteúdo gerado por IA sem revisão com erros de tradução | Média | Médio | Validador automático + segunda passada + botão do aluno "reportar erro" + despublicar no admin | lead-dados |
| Assédio, spam ou golpe no chat (inclusive DM) | Média | Alto | Filtro, rate limit, links desativados, bloqueio, denúncia, banimento, auditoria | lead-seguranca / lead-frontend |
| 12 jogos estouram o prazo | Média | Médio | Motor comum; 9 Must + 3 Should cortáveis; cruzadas com layouts pré-gerados | lead-frontend |
| Push não chega no iPhone sem instalar o PWA | Alta | Baixo | Onboarding ensina a instalar; lembrete é complemento | lead-frontend |
| XP forjado para subir no ranking | Baixa | Médio | Validação no RPC + teto diário + auditoria de anomalias | lead-dados |
| Backup inexistente no plano gratuito | Média | Alto | Dump lógico semanal fora do Supabase + teste de restauração | lead-infra |

## 18. Autorizações do usuário
- Commits locais: **perguntar a cada onda** (sem preferência no questionário).
- Push/PR: perguntar.
- Deploy em preview/staging: perguntar.
- Deploy em produção: perguntar.
- Gastos em cloud: **R$ 0** (somente planos gratuitos).
- Contas Vercel, Supabase e GitHub: você cria/conecta; o time não manipula credenciais.

## 19. Premissas e questões em aberto
- **Premissas (podem ser ajustadas na aprovação):**
  - Níveis 1–5 cobrindo A1→B1, com 12 etapas de 10 palavras cada (~600 palavras); temporada de ranking trimestral; semana fecha segunda-feira 00:00 (Brasília).
  - XP:
    - 10 por jogo concluído + 1 por acerto (máx. 20 por jogo) + 5 por partida perfeita;
    - etapa = 3 jogos;
    - teto de 600 XP/dia.
  - Vidas, sequência e revisão:
    - 5 vidas por partida; sem vidas, a partida falha sem XP e pode ser repetida;
    - a sequência conta no dia em que ao menos 1 jogo é concluído;
    - protetor de sequência: ganha 1 a cada 7 dias seguidos, máximo 2, usado automaticamente;
    - meta diária = minutos de jogo ativo;
    - palavra "aprendida" = caixa Leitner ≥ 3.
  - Conquistas:
    - first-lesson = 1ª etapa concluída;
    - early-bird = jogo concluído entre 5h e 8h;
    - night-owl-mode = jogo concluído entre 22h e 2h;
    - class-champion = sua turma fecha a semana em 1º;
    - fast-talker = 50 mensagens enviadas no chat (sem voz, o ícone de balão vira conquista social);
    - perfect-round = jogo sem erros.
  - Avatares de uma lista pixel pronta (sem upload de foto). Imagens das palavras via Twemoji (CC BY 4.0) com crédito.
  - Primeiro admin: seu usuário, promovido por script na Onda 5. Interface só em PT-BR.
  - Mockups antigos com Teacher Mode, voz e Premium são referência visual apenas; os elementos removidos não entram.
- **Em aberto:**
  - Domínio próprio ou subdomínio `*.vercel.app` no lançamento? — decide o usuário na Onda 5.
  - Texto jurídico final de Termos/Privacidade — o time entrega um texto-base; a validação jurídica fica com o usuário.

## 20. Definição de pronto do projeto
- [ ] Todas as tarefas Must aprovadas pelos leads com evidência
- [ ] Gates de QA e segurança sem achados CRÍTICA/ALTA
- [ ] Verificação final na raiz passando (lint, typecheck, test, build, E2E)
- [ ] NFRs verificados (Lighthouse, axe, smoke de carga)
- [ ] Documentação de execução local, deploy, runbook e catálogo de env
