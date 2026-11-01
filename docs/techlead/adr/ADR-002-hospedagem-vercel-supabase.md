# ADR-002 — Hospedagem: Vercel (Hobby) + Supabase (Free), região São Paulo

- Status: Proposto · Data: 2026-10-29 · Decisor: usuário

## Contexto
Orçamento zero no início, até 1.000 alunos, público no Brasil.

## Decisão
Vercel no plano gratuito para o app (CDN, funções serverless, Cron) e Supabase no plano gratuito (Postgres, Auth, Realtime),
ambos na região mais próxima de São Paulo. Escala horizontal fica a cargo da plataforma serverless; não há cluster nem autoscaling a configurar.

## Consequências
- (+) Custo R$ 0, zero operação de servidor.
- (−) Limites do plano gratuito (tamanho do banco, conexões Realtime, pausa de projeto inativo no Supabase, uso não comercial na Vercel Hobby, frequência do Cron). Os números exatos são confirmados na Onda 0 e registrados em `docs/infra/vercel-supabase.md`.
- (−) Sem backup gerenciado no plano gratuito: dump lógico semanal fora do Supabase (O5-IN-02).
- Gatilho de upgrade: monetização ou uso perto de 80 % de qualquer limite → Vercel Pro + Supabase Pro.

## Alternativas consideradas
- AWS (padrão do time): custo e operação incompatíveis com o orçamento.
- VPS com Docker: custo baixo fixo, mas exige manutenção.
