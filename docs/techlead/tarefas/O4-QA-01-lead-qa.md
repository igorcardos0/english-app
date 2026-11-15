# Tarefa O4-QA-01 — Gate de qualidade
Para: lead-qa | De: techlead | Onda: 4 | Tipo: IMPLEMENTACAO + AUDITORIA

## Contexto
BitEnglish, PWA em Next.js 16 + Supabase local (API em 55321, DB em 55322; `pnpm db:start|reset|test`).
- Ondas 0–3 commitadas (HEAD `6402099`): auth com MFA do admin, 12 jogos, gamificação, ranking, turmas, chat realtime, admin e push.
- Plano: `docs/techlead/PLANO.md`, com RF-01..25 e RNF-01..10; rotas em `docs/frontend/rotas.md`; dados em `docs/dados/`.
- E2E existentes em `tests/e2e/{smoke,shell,study,social}.spec.ts` (Playwright, Pixel 7 e iPhone 14). Os fixtures criam contas pela API local; o admin gera o TOTP no teste (`docs/dados/modelo.md` §15.4).
- Em paralelo o lead-dados mexe em `supabase/**`: não edite nada ali. Se o banco mudar no meio do trabalho, rode `pnpm db:reset`.
- Rode `pnpm db:reset` antes de cada suíte E2E: os testes deixam dados.

## Entregáveis
1. **Correções conhecidas:**
   - `tests/e2e/smoke.spec.ts` espera o placeholder antigo da landing;
   - `tests/e2e/shell.spec.ts:120` espera "Continuar" no passo 6, mas a UI segue a spec e mostra "Entendi" no iPhone.

   Alinhe os testes à spec, sem mudar a UI.
2. **E2E dos 6 fluxos críticos** (consolidar e completar):
   - cadastro com 18+ e termos → onboarding → Início;
   - login, logout e recuperação de senha (tela);
   - estudar uma etapa → XP e sequência atualizados;
   - revisão espaçada;
   - chat entre 2 contas, com palavrão bloqueado e bloqueio de DM;
   - admin com aal2: cria turma, aluno entra pelo código, move o aluno, auditoria registrada, banimento derruba a sessão do aluno.

   Inclua também: aluno recebe 404 em `/admin`; tela "precisa de rede" quando offline.
3. **Acessibilidade:** axe (`@axe-core/playwright`) em todas as rotas principais, de aluno e admin, em 360 e 1440 px, com zero serious/critical. Inclua um teste de teclado nos jogos (pelo menos 3).
4. **Lighthouse CI** local (config `lighthouserc` + script `pnpm test:lh`) em landing, `/inicio`, um jogo e `/ranking`, com metas: Performance ≥ 90 mobile, A11y = 100, SEO ≥ 90 na landing, CLS < 0.1.
5. **Auditoria de cobertura:** `vitest --coverage`, com a meta ≥ 80 % em `src/games/**/logic.ts` e `src/lib/**`. Liste as lacunas relevantes e escreva testes unitários para as maiores (até cobrir as metas).
6. Scripts no `package.json`: `test:e2e` (todos) e `test:a11y`, se fizer sentido. Documente em `docs/qa/README.md`.

## Critérios de aceite
- [ ] Toda a suíte E2E verde em Chromium (Pixel 7) e WebKit (iPhone 14), em 2 execuções seguidas (sem flaky).
- [ ] axe sem serious/critical; Lighthouse dentro das metas, ou o desvio é documentado com a causa.
- [ ] `pnpm verify` exit 0; nenhum commit.
- [ ] Bugs de produto encontrados vão para o relatório, cada um com passo a passo, severidade e lead dono. **Não corrija código de produto (`src/**`)**: a correção volta para o dono.

## Escopo de arquivos
Pode: `tests/**`, `playwright.config.*`, `lighthouserc.*`, `vitest.config.*`, testes `*.test.ts(x)` ao lado do código em `src/**` (só arquivos de teste novos), `docs/qa/**`, `package.json` (scripts e devDeps de teste).
Não pode: código de produto em `src/**`, `supabase/**`, `content/**`, `.github/**` (sugira mudanças de CI no relatório).

## Entrega
Relatório em `docs/techlead/relatorios/O4-QA-01-lead-qa.md`; resumo ≤ 40 linhas.
