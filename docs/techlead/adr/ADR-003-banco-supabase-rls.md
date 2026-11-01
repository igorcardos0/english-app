# ADR-003 — Banco: Supabase Postgres com migrations SQL, RLS e funções

- Status: Proposto · Data: 2026-10-29 · Decisor: techlead

## Contexto
O padrão do time usa Prisma. Com Supabase, o cliente acessa o banco direto (PostgREST/Realtime) e a segurança depende de RLS.
Prisma não modela RLS, policies nem triggers e adicionaria uma segunda fonte de verdade.

## Decisão
Schema versionado em migrations SQL (`supabase/migrations`) com Supabase CLI; RLS habilitada em todas as tabelas;
regras de negócio sensíveis (XP, sequência, conquistas, ranking, moderação, entrar em turma) em funções SQL/RPC;
tipos TypeScript gerados em `supabase/types/database.ts`; testes de banco com pgTAP (`supabase test db`).

## Consequências
- (+) Segurança no banco, independente do cliente; menos código de servidor.
- (+) Realtime do chat respeita as mesmas policies.
- (−) Lógica em SQL exige testes pgTAP disciplinados (gate obrigatório).

## Alternativas consideradas
- Prisma + acesso só pelo servidor: perde Realtime com RLS e duplica regras.
- Drizzle: mesmo problema de policies/triggers fora do ORM.
