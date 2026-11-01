# ADR-006 — Chat entre alunos com Supabase Realtime e moderação no banco

- Status: Proposto · Data: 2026-10-29 · Decisor: techlead

## Contexto
O usuário quer sala geral, sala da turma e mensagens privadas, com filtro de palavrões, denúncia, bloqueio, exclusão e banimento pelo admin e aviso "English only".

## Decisão
Mensagens gravadas em `messages` com RLS por participação na sala (`chat_rooms` dos tipos `general`, `class`, `direct`);
Supabase Realtime (Postgres Changes) entrega as inserções aos participantes. Trigger `BEFORE INSERT` aplica:
usuário banido/suspenso, bloqueio (DM), rate limit (20/min, 300/dia), tamanho ≤ 500 caracteres e filtro de palavrões PT/EN (lista mantida no banco).
Links não viram hiperlinks. Exclusão pelo admin é lógica (`deleted_at`) e entra na auditoria. Retenção de 180 dias.

## Consequências
- (+) Regras valem para qualquer cliente; nenhuma infraestrutura extra.
- (−) Filtro por lista tem falsos positivos/negativos; denúncia + banimento cobrem o restante.
- (−) Conexões Realtime limitadas no plano gratuito (dimensionado para 100 simultâneos).

## Alternativas consideradas
- Serviço de chat de terceiros: custo e dados pessoais fora do projeto.
