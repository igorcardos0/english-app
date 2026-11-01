# ADR-001 — App único Next.js full-stack (sem monorepo, sem API separada)

- Status: Proposto · Data: 2026-10-29 · Decisor: techlead (diretriz do usuário)

## Contexto
O padrão do time é monorepo (pnpm + Turborepo) com web Next.js e API NestJS separada. O usuário pediu explicitamente
simplicidade ("é só um Next.js com PWA, Vercel e Supabase"), orçamento zero e até 1.000 alunos em 12 meses. Não há app nativo.

## Decisão
Um único app Next.js (App Router) na raiz do repositório. Lógica de servidor em Server Actions e Route Handlers;
regras críticas (XP, ranking, moderação, autorização) em funções SQL e RLS do Supabase.

## Consequências
- (+) Menos peças, um deploy, custo zero, lançamento mais rápido.
- (+) Tipos do banco gerados e consumidos no mesmo projeto.
- (−) Se surgir app nativo, a API terá de ser extraída ou exposta por rotas versionadas; as RPCs do Supabase já servem de contrato.
- lead-backend fica fora do projeto; o lead-frontend é dono de todo `src/**`.

## Alternativas consideradas
- Monorepo + NestJS (padrão do time): mais robusto para múltiplos clientes, desproporcional ao escopo e ao orçamento.
