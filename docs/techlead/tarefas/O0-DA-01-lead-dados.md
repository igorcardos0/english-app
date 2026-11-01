# Tarefa O0-DA-01 — Modelo de dados, RLS, RPCs e regras de gamificação (Supabase)
Para: lead-dados | De: techlead | Onda: 0 | Tipo: ESPECIFICACAO + IMPLEMENTACAO

## Contexto
BitEnglish é um PWA gratuito para adultos brasileiros aprenderem vocabulário de inglês com mini-jogos (sem voz), com XP, sequência,
conquistas, ranking de pessoas/turmas, turmas por código de convite, chat entre alunos e área admin do dono. Até 1.000 alunos em 12 meses.
Stack: app único Next.js + **Supabase (Free)**: Postgres, Auth (e-mail+senha), Realtime. **Não há API separada**: as regras críticas
ficam no banco (RLS + funções). Raiz: `X:\projects\english-app`. Plano: `docs/techlead/PLANO.md` (ler §4, §5, §11, §12, §19);
ADR-003 (banco), ADR-004 (auth), ADR-006 (chat), ADR-007 (conteúdo), ADR-008 (push).
Em paralelo nesta onda: lead-infra (scaffold e `package.json`), lead-design, lead-seguranca (threat model em `docs/seguranca/`).

## Objetivo
Banco completo, seguro e testado para todo o MVP, com tipos gerados e regras de gamificação documentadas.

## Entregáveis
1. `supabase init` → `supabase/config.toml` (Auth: e-mail+senha com confirmação; senha mínima 8). Use a CLI via `pnpm dlx supabase@<versão estável>` (confirme com `npm view supabase version`); **não** edite `package.json` nem instale global. Docker Desktop já está rodando.
2. Migrations em `supabase/migrations/` cobrindo:
   - **Perfis e turmas:**
     - `profiles` (display_name, avatar_key, role `student|admin`, daily_goal_minutes, timezone padrão `America/Sao_Paulo`, suspended_until);
     - `classes` (nome, emblem_symbol × emblem_color, invite_code único no formato `XXXX-9X9` como `RAIO-7K2`);
     - `class_members` (1 turma por aluno).
   - **Conteúdo:** `levels` (A1→B1), `stages`, `words`, `stage_words`, `sentences`. Estado `published`; campos pensados para os 12 jogos: EN, PT, classe gramatical, `emoji` (código Twemoji) opcional, exemplo EN/PT, distratores, pista de cruzadas.
   - **Jogo e progresso:**
     - `game_sessions`: `start_game_session` grava o horário do servidor e `complete_game_session` valida tudo;
     - `daily_stats` (dia em `America/Sao_Paulo`: xp, active_seconds, games_completed);
     - `word_progress` (Leitner 5 caixas: 1, 2, 4, 7, 15 dias);
     - `streaks` (current, longest, last_active_date, freezes ≤ 2);
     - `achievements` (seed dos 10 códigos: first-lesson, streak-7-days, streak-30-days, words-100, words-500, perfect-round, class-champion, early-bird, night-owl-mode, fast-talker) e `user_achievements`.
   - **Chat:**
     - `chat_rooms` (`general` | `class` | `direct`) e `chat_members` (para direct);
     - `messages` (≤ 500 caracteres, `deleted_at`/`deleted_by`) com publicação Realtime;
     - `blocks`, `reports`, `bans`, `profanity_terms` (PT e EN, lista inicial).
   - **Outros:** `push_subscriptions`, `content_reports`, `settings` (temporada, meta padrão, limites do chat, flag do tutor), `audit_log`.
3. **RLS em todas as tabelas.** Função `is_admin()` (SECURITY DEFINER, `search_path` fixo).
   - **Aluno:** lê o conteúdo publicado; lê e escreve só o que é dele; lê o ranking pelas funções.
   - **Chat:** lê só as salas de que participa (geral = todo autenticado não banido; turma = membros; direct = os 2 participantes).
   - **Admin:** gerencia tudo pelas RPCs administrativas.
4. **Funções/RPCs** (SECURITY DEFINER quando necessário, com validação de entrada):
   - **Jogo:**
     - `start_game_session(stage_id, game_type)`;
     - `complete_game_session(session_id, correct, wrong, items, word_results jsonb)`: valida duração mínima pelo relógio do servidor, `correct + wrong ≤ items`, XP máximo por jogo e teto diário; atualiza `daily_stats`, sequência e protetor, Leitner, conquistas e progresso de etapa/nível; retorna as recompensas (xp, nível, sequência, conquistas novas).
   - **Consultas:**
     - `due_reviews(limit)`;
     - `get_ranking(scope people|classes, period week|month|season, mode sum|avg)` com fronteiras no fuso de Brasília (semana fecha segunda 00:00) e temporada lida de `settings`;
     - `get_home_summary()`.
   - **Turma e conta:**
     - `join_class_by_code(code)`, limitada a 10 tentativas/hora por usuário;
     - `delete_my_account()` (ou o desenho equivalente com a rota de servidor, se apagar de `auth.users` exigir a Admin API — documente).
   - **Admin** (cada uma grava em `audit_log`): `admin_set_role`, `admin_move_user`, `admin_suspend_user`/`admin_ban_user`, `admin_delete_message`, `admin_create_class`/`update`, `admin_regenerate_invite_code`, `admin_set_published`, `admin_update_settings`.
5. **Trigger `BEFORE INSERT` em `messages`:** usuário banido/suspenso, bloqueio em DM, rate limit (20/min, 300/dia), tamanho, filtro de palavrões. Rejeita com código de erro estável, que o frontend traduz em mensagem.
6. **Retenção:** game_sessions 90 dias, messages 180 dias. Rotina com `pg_cron`, se disponível no Supabase Free, ou documentada para o cron da Vercel.
7. **Índices** para ranking por período, mensagens por sala e tempo, reviews pendentes e sessões por usuário. Mostrar o `EXPLAIN` no relatório.
8. **Testes pgTAP** em `supabase/tests/`: RLS de cada tabela × papel (anônimo, aluno A, aluno B, admin, banido) e as RPCs principais, incluindo as tentativas de fraude de XP e de ver DM alheia.
9. **Tipos e seed:**
   - `supabase/types/database.ts` gerado;
   - `supabase/seed.sql` mínimo: 2 níveis × 2 etapas de exemplo, sala geral, 1 turma de exemplo;
   - usuários **locais de teste** `admin@bitenglish.test` e `aluno@bitenglish.test`, com senha de teste documentada só no seed e no relatório (nunca credencial real).
10. **Documentação:**
    - `docs/dados/modelo.md`: ERD Mermaid; por entidade: propósito, chaves, índices, volume estimado, retenção, classificação LGPD;
    - `docs/dados/gamificacao.md`: regras exatas, usando as premissas do PLANO §19;
    - `content/schema.json` (JSON Schema do pacote de conteúdo que a O1-DA-02 vai preencher) e `docs/dados/conteudo.md`.

## Critérios de aceite (verificáveis)
- [ ] `pnpm dlx supabase@<versão> db reset` aplica migrations + seed do zero sem erro.
- [ ] `pnpm dlx supabase@<versão> test db` passa (saída resumida no relatório), cobrindo todas as tabelas × papéis.
- [ ] Consulta de verificação mostra 0 tabelas do schema `public` sem RLS.
- [ ] `EXPLAIN ANALYZE` de `get_ranking` e da listagem de mensagens usa índice (com o seed ampliado por um script de carga sintética, se necessário).
- [ ] `supabase/types/database.ts` gerado e coerente com as migrations.
- [ ] As regras de `gamificacao.md` batem com o que `complete_game_session` faz (casos testados no pgTAP).

## Escopo de arquivos
- Pode criar/alterar: `supabase/**`, `content/schema.json`, `docs/dados/**`.
- Não pode alterar: `package.json`, lockfile, `src/**`, `design/**`, `public/**`, `docs/design/**`, `docs/seguranca/**`, `docs/infra/**`, `docs/techlead/**`.

## Entradas (contratos e referências)
- `docs/techlead/PLANO.md` (§4, §5, §11, §12, §19) e ADR-003/004/006/007/008.
- O threat model está sendo escrito em paralelo em `docs/seguranca/threat-model.md`. Se já existir quando você revisar, alinhe-se; senão, siga o PLANO §12.

## Restrições
- Postgres do Supabase, timezone `America/Sao_Paulo` para tudo que é "dia".
- IDs públicos não sequenciais (UUID).
- Nenhum segredo real.
- Caber no plano gratuito (~500 MB): agregados diários e retenção.
- Tabelas e colunas em `snake_case`, em inglês.

## Fora de escopo
- O pacote de ~600 palavras (é a O1-DA-02).
- Telas e rotas Next.js.
- Envio de push (só a tabela).
- Deploy no Supabase em nuvem.

## Entrega
Escreva o relatório completo em `docs/techlead/relatorios/O0-DA-01-lead-dados.md` e retorne o resumo no formato do protocolo (≤ 40 linhas).
