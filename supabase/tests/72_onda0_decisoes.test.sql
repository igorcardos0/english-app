-- 72 · Decisões da Onda 0 (docs/techlead/decisoes-autonomas.md) e divergências do threat model (§10/§9.5):
--   D-A6 wrong = vidas perdidas · D-A7 audit_log 24 meses via pg_cron · D-A9 Termos + 18+ no cadastro
--   D-A13 emblemas = assets, códigos dos 12 jogos, restrições por jogo alinhadas ao design
--   SR-DA-11 timezone não editável · SR-DA-53 GraphQL fora · SR-DA-02/04 anon sem EXECUTE · SR-DA-50 reautenticação
-- D-A2 (confirmação de e-mail desligada) e D-A8 (senha mínima 8) são configuração do GoTrue, fora do Postgres:
-- verificados por supabase/scripts/auth-smoke.mjs (docs/dados/modelo.md §15.3).
begin;
\ir _helpers/helpers.psql
select * from no_plan();

do $$
begin
  perform tests.seed_content();
  perform tests.create_user('V');
  perform tests.create_user('R');
  perform tests.create_user('M');
  perform tests.create_user('ADM');
  perform tests.make_admin('ADM');
end $$;

-- ================================================================ D-A6: wrong = vidas perdidas (0..5)
select tests.authenticate_as('V');
select results_eq($$select r ->> 'status', (r ->> 'xp_awarded')::int from (select tests.play('l1-s01', 'memory', 6, 6, 3, 60, '[]') as r) x$$,
                  $$values ('completed'::text, 16)$$, 'D-A6 memory 6 itens, 6 acertos, 3 vidas perdidas (correct + wrong > items) → completed, 16 XP');
select is(tests.play('l1-s01', 'word_search', 6, 2, 5, 60, '[]') ->> 'status', 'failed', 'D-A6 5 vidas perdidas → failed (0 XP)');
select is(tests.play('l1-s01', 'word_search', 6, 6, 6, 60, '[]') ->> 'reason', 'INVALID_COUNTS', 'D-A6 wrong 6 (> 5 vidas) → INVALID_COUNTS');
select is(tests.play('l1-s01', 'hangman', 6, 3, 2, 60, '[]') ->> 'reason', 'INVALID_COUNTS',
          'D-A6 não falhou e correct + wrong < items (item sem resolução) → INVALID_COUNTS');
select tests.clear_auth();

-- ================================================================ D-A7: audit_log 24 meses, expurgado pelo pg_cron diário
select results_eq($$select schedule, command, active from cron.job where jobname = 'bitenglish-purge-expired-data'$$,
                  $$values ('30 6 * * *'::text, 'select public.purge_expired_data();'::text, true)$$,
                  'D-A7 job pg_cron diário (03:30 Brasília) chama purge_expired_data()');
select ok((select p.prosrc ~ 'audit_log' and p.prosrc ~ $q$interval '24 months'$q$ from pg_proc p where p.oid = 'public.purge_expired_data()'::regprocedure),
          'D-A7 purge_expired_data apaga audit_log com mais de 24 meses (efeito: 50_retention_cron)');

-- ================================================================ D-A9: Termos + 18+ obrigatórios
select col_not_null('public', 'profiles', 'terms_version', 'D-A9 profiles.terms_version obrigatório');
select col_not_null('public', 'profiles', 'adult_confirmed', 'D-A9 profiles.adult_confirmed obrigatório');
select throws_ok($$select tests.create_user('SEM18', null, '{"display_name":"Sem 18","terms_version":"2026-10"}'::jsonb)$$, 'P0001', 'TERMS_NOT_ACCEPTED',
                 'D-A9 cadastro sem a declaração 18+ → TERMS_NOT_ACCEPTED');
select throws_ok($$select tests.create_user('SEMT', null, '{"display_name":"Sem Termos","adult_confirmed":true}'::jsonb)$$, 'P0001', 'TERMS_NOT_ACCEPTED',
                 'D-A9 cadastro sem aceite dos Termos → TERMS_NOT_ACCEPTED');
select throws_ok($$update public.profiles set adult_confirmed = false$$, '23514', null, 'D-A9 CHECK impede adult_confirmed = false (como postgres)');

-- ================================================================ D-A13: emblemas = public/brand/emblems/<symbol>-<color>.svg
select lives_ok($$
  insert into public.classes (name, emblem_symbol, emblem_color, invite_code)
  select 'Emblema ' || s || ' ' || c, s, c,
         'EMBL-' || (2 + (row_number() over ()) % 8)::text || chr(65 + ((row_number() over ())::int / 8)) || '2'
    from unnest(array['crown','flame','lightning','mountain','planet','rocket','stars','wave']) s
   cross join unnest(array['full','gray','navy']) c
$$, 'D-A13 as 24 combinações de emblema dos assets são aceitas');
select throws_ok($$insert into public.classes (name, emblem_symbol, emblem_color, invite_code) values ('Velha 1', 'bolt', 'full', 'VELH-2A2')$$,
                 '23514', null, 'D-A13 chave provisória bolt recusada');
select throws_ok($$insert into public.classes (name, emblem_symbol, emblem_color, invite_code) values ('Velha 2', 'star', 'full', 'VELH-2B2')$$,
                 '23514', null, 'D-A13 chave provisória star recusada');
select throws_ok($$insert into public.classes (name, emblem_symbol, emblem_color, invite_code) values ('Velha 3', 'lightning', 'gold', 'VELH-2C2')$$,
                 '23514', null, 'D-A13 cor provisória gold recusada');
select tests.authenticate_as('ADM');
select is(public.admin_create_class('Turma Estrela', 'stars', 'navy') ->> 'emblem_symbol', 'stars', 'D-A13 admin_create_class aceita stars/navy');
select throws_ok($$select public.admin_create_class('Turma Velha', 'bolt', 'gold')$$, 'P0001', 'INVALID_ARGUMENT',
                 'D-A13 admin_create_class recusa as chaves provisórias');
select tests.clear_auth();

-- ================================================================ D-A13: códigos dos 12 jogos (snake_case; scramble é a exceção mantida)
select set_eq($$select code from public.game_types$$,
              array['memory','word_search','hangman','scramble','match_pairs','quick_quiz','fill_blank','picture_word',
                    'crossword','sentence_order','true_false','type_translation'],
              'D-A13 os 12 códigos = tabela slug × code de docs/design/ux/jogos/README.md');
select is_empty($$select code from public.game_types where code !~ '^[a-z]+(_[a-z]+)*$'$$, 'D-A13 códigos em snake_case');

-- ================================================================ D-A13: restrições por jogo × tabela do design
-- toda partida da tabela de restrições cabe em [min_items, max_items] (modo etapa)
select is_empty($$
  select d.code from (values ('memory', 6, 6), ('word_search', 4, 6), ('hangman', 4, 6), ('scramble', 4, 6),
                             ('match_pairs', 5, 10), ('quick_quiz', 10, 10), ('fill_blank', 3, 5), ('picture_word', 4, 6),
                             ('crossword', 5, 7), ('sentence_order', 3, 4), ('true_false', 10, 10), ('type_translation', 4, 6)) d(code, lo, hi)
    join public.game_types g on g.code = d.code
   where d.lo < g.min_items or d.hi > g.max_items
$$, 'D-A13 itens por partida do design cabem nos limites antifraude de cada jogo');
select set_eq($$select code from public.game_types where uses_sentences$$, array['sentence_order'],
              'D-A13 só sentence_order usa sentences (fill_blank usa example_en; true_false usa en/pt)');
select results_eq($$select code, review_min_items from public.game_types where review_allowed order by code$$,
                  $$values ('match_pairs'::text, 4::smallint), ('quick_quiz'::text, 1::smallint)$$,
                  'D-A13 revisão: quick_quiz a partir de 1 palavra, match_pairs a partir de 4');
select throws_ok($$update public.game_types set review_min_items = 2 where code = 'memory'$$, '23514', null,
                 'D-A13 review_min_items só existe em jogo com revisão');
select throws_ok($$update public.game_types set review_min_items = null where code = 'quick_quiz'$$, '23514', null,
                 'D-A13 jogo com revisão precisa de review_min_items');

-- revisão do Quiz relâmpago com 1..4 palavras vencidas
select tests.authenticate_as('R');
select is(tests.play(null, 'quick_quiz', 1, 1, 0, 60, '[]', 'review') ->> 'status', 'completed', 'G-37 / D-A13 revisão quick_quiz com 1 palavra → aceita');
select is(tests.play(null, 'quick_quiz', 4, 3, 1, 60, '[]', 'review') ->> 'status', 'completed', 'G-37 / D-A13 revisão quick_quiz com 4 palavras → aceita');
select is(tests.play(null, 'quick_quiz', 0, 0, 0, 60, '[]', 'review') ->> 'reason', 'INVALID_COUNTS', 'D-A13 revisão com 0 itens → INVALID_COUNTS');
select is(tests.play('l1-s01', 'quick_quiz', 4, 4, 0, 60, '[]') ->> 'reason', 'INVALID_COUNTS',
          'G-37 / D-A13 fora da revisão o piso do quick_quiz continua 5');
select is(tests.play(null, 'match_pairs', 3, 3, 0, 60, '[]', 'review') ->> 'reason', 'INVALID_COUNTS', 'G-38 / D-A13 revisão match_pairs com 3 → INVALID_COUNTS');
select is(tests.play(null, 'match_pairs', 4, 4, 0, 60, '[]', 'review') ->> 'status', 'completed', 'G-38 / D-A13 revisão match_pairs com 4 → aceita');
select tests.clear_auth();

-- jogos de palavra × frase
select tests.authenticate_as('M');
select is(tests.play('l1-s01', 'fill_blank', 3, 3, 0, 60, '[]') ->> 'status', 'completed', 'D-A13 fill_blank com 3 palavras aptas (mín. do design) → aceito');
select is(tests.play('l1-s01', 'true_false', 10, 10, 0, 60, '[]') ->> 'status', 'completed', 'D-A13 true_false com 10 afirmações → aceito');
select is(tests.play('l1-s01', 'crossword', 7, 7, 0, 60, '[]') ->> 'status', 'completed', 'D-A13 crossword com 7 palavras (grade 7 × 7) → aceito');
select tests.clear_auth();

-- pista de cruzadas: inglês simples, ≤ 60 caracteres (barra de 2 linhas)
select lives_ok(format($$update public.words set crossword_clue = %L where key = 'tw01'$$, repeat('a', 60)), 'D-A13 crossword_clue com 60 caracteres → aceito');
select throws_ok(format($$update public.words set crossword_clue = %L where key = 'tw01'$$, repeat('a', 61)), '23514', null,
                 'D-A13 crossword_clue com 61 caracteres → recusado');

-- ================================================================ threat model §10: divergências confirmadas
select set_eq($$select column_name::text from information_schema.column_privileges
                where grantee = 'authenticated' and table_schema = 'public' and table_name = 'profiles' and privilege_type = 'UPDATE'$$,
              array['avatar_key','daily_goal_minutes','display_name','onboarded_at'],
              'SR-DA-11 UPDATE do aluno em profiles só nas colunas editáveis (timezone fora)');
select tests.authenticate_as('V');
select throws_ok($$update public.profiles set timezone = 'Asia/Tokyo' where id = auth.uid()$$, '42501', null, 'SR-DA-11 aluno não altera timezone');
select tests.clear_auth();
select is(tests.sys_value(format('select timezone from public.profiles where id = %L', tests.uid('V'))), 'America/Sao_Paulo',
          'SR-DA-11 timezone inalterado');
select is_empty($$select 1 from pg_extension where extname = 'pg_graphql'$$, 'SR-DA-53 pg_graphql não instalado');
select is_empty($$select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                   where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'EXECUTE')$$,
                'SR-DA-02/04 EXECUTE de anon revogado em todas as funções de public');
select is_empty($$select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                   where n.nspname = 'public' and has_function_privilege('public', p.oid, 'EXECUTE')$$,
                'SR-DA-04 EXECUTE de PUBLIC revogado em todas as funções de public');
select tests.authenticate_as('V', tests.amr_password(600));
select throws_ok($$select public.delete_my_account()$$, 'P0001', 'REAUTH_REQUIRED', 'SR-DA-50 senha confirmada há 10 min → REAUTH_REQUIRED');
select tests.clear_auth();
select tests.authenticate_as('V', tests.amr_password(60));
select lives_ok($$select public.delete_my_account()$$, 'SR-DA-50 senha confirmada há 1 min → exclusão aceita');
select tests.clear_auth();

select * from finish();
rollback;
