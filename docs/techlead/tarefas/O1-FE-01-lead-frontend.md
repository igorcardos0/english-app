# Tarefa O1-FE-01 — Casca do app, landing, auth e PWA
Para: lead-frontend | De: techlead | Onda: 1 | Tipo: IMPLEMENTACAO

## Contexto
BitEnglish: PWA gratuito, mobile-first, para adultos BR aprenderem vocabulário de inglês com 12 mini-jogos pixel art (sem voz, sem Premium).
App único Next.js 16 (App Router, `src/`) + Supabase (local já rodando: API `http://127.0.0.1:55321`; `.env.local` existe, não versionar).
Plano `docs/techlead/PLANO.md` (RF-01, 02, 03, 13 parcial, 22, 23; §9 ownership). Decisões do techlead em `docs/techlead/decisoes-autonomas.md`
(**modo enxuto D-A1**: app funcionando, testes unitários do essencial; o rigor pesado fica na Onda 4).
Em paralelo: lead-dados e lead-infra fazem correções em `supabase/**`, `.github/**`, `docs/infra/**` (os tipos `supabase/types/database.ts` podem ser regenerados; rode `pnpm typecheck` no fim).

## Objetivo
App navegável com login, layout da marca e PWA instalável — a base sobre a qual as ondas 2 e 3 constroem.

## Entregáveis
- `src/app/globals.css` importando `src/styles/tokens.css`; fontes Pixelify Sans e Nunito via `next/font` com as variáveis `--font-pixelify-sans` e `--font-nunito`; `data-theme`/`data-motion` aplicados antes da pintura (ver `docs/design/brand-guide.md`).
- Landing (RF-01) estática conforme `docs/design/ux/` (sem Premium/voz); Termos e Privacidade com texto-base (tópicos de `docs/seguranca/lgpd.md`).
- Auth com `@supabase/ssr`: cadastrar (e-mail, senha ≥ 8, nome, aceite de termos `terms_version` + `adult_confirmed: true` — contrato em `docs/dados/`), entrar, recuperar senha, sair. Confirmação de e-mail está desligada (D-A2).
- `src/proxy.ts`/middleware de sessão com matcher que **exclui** estáticos, `/_next`, imagens, `sw.js`, manifest e `/api/cron/*` (SR-FE-19; código-base em `docs/seguranca/threat-model.md` §8.7) + cabeçalhos/CSP de §8.7.
- Onboarding (RF-03): nome, avatar (`public/brand/avatars`), meta diária 5/10/15, código de turma opcional (`join_class_by_code`), dicas de instalar o PWA e ativar lembrete (o lembrete real vem na Onda 3: aqui só o passo visual "Em breve" se ainda não houver).
- Layout autenticado com BottomNav (Início, Estudar, Jogos, Ranking, Perfil) e AppHeader com atalho do Chat, conforme `docs/design/ux/`; páginas das abas com estado vazio/placeholder (serão preenchidas nas ondas 2 e 3).
- Perfil/Configurações básico: nome, avatar, meta diária, tema, sair, **excluir conta** (reautenticação por senha nos últimos 5 min — contrato em `docs/dados/`), item Admin visível só para admin.
- Área `/admin` protegida no servidor (papel admin + MFA `aal2`, D-A3): tela de inscrição/desafio TOTP do Supabase Auth e casca das 6 seções (conteúdo das seções vem na Onda 3).
- PWA: `app/manifest.ts` com ícones de `public/brand`, `public/sw.js` com página offline (mascote, "precisa de internet"), registro do SW.
- Tradução dos códigos de erro do banco (`docs/dados/erros.md`) em mensagens PT-BR (`src/lib/errors.ts`).
- `docs/frontend/rotas.md` (rotas, renderização, cache).
- Testes unitários dos utilitários (env, errors, validações de formulário).

## Critérios de aceite
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm build` limpos.
- [ ] E2E local mínimo (adicione em `tests/e2e/shell.spec.ts`): cadastrar → onboarding → Início; aluno em `/admin` recebe 404/redirect; página offline renderiza.
- [ ] Lighthouse mobile da landing: Performance ≥ 90 e demais ≥ 90 (rode `pnpm dlx @lhci/cli autorun` ou Lighthouse local; registre números).
- [ ] Nenhum segredo no cliente (busca por `SUPABASE_SECRET_KEY` só em código de servidor).

## Escopo de arquivos
Pode: `src/**` (exceto `src/styles/tokens.css`), `public/sw.js`, `public/icons/**`, `next.config.ts`, `tests/e2e/shell.spec.ts`, `docs/frontend/**`, `package.json` (só acrescentar dependências).
Não pode: `supabase/**`, `design/**`, `public/brand/**`, `.github/**`, `docs/{dados,design,seguranca,infra,techlead}/**` (exceto seu relatório).

## Fora de escopo
Jogos, trilha, gamificação (Onda 2); ranking, chat, admin funcional, push (Onda 3). Commits.

## Entrega
Relatório em `docs/techlead/relatorios/O1-FE-01-lead-frontend.md`; resumo ≤ 40 linhas.
