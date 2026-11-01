-- 02 · RLS do conteúdo (levels, stages, words, stage_words, sentences, game_types, achievements)
-- × anon/dono/outro aluno/admin/banido; escrita só admin, auditada (modelo.md §5.5, §6; SR-DA-13, 45)
begin;
\ir _helpers/helpers.psql
select * from no_plan();

do $$
begin
  perform tests.seed_content();
  perform tests.create_user('A');
  perform tests.create_user('B');
  perform tests.create_user('ADM');
  perform tests.create_user('BAN');
  perform tests.make_admin('ADM');
  perform tests.ban('BAN');
end $$;

-- ================================================================ anon
select tests.authenticate_anon();
select throws_ok($$select count(*) from public.levels$$,       '42501', null, '§6 anon: levels → 42501');
select throws_ok($$select count(*) from public.stages$$,       '42501', null, '§6 anon: stages → 42501');
select throws_ok($$select count(*) from public.words$$,        '42501', null, '§6 anon: words → 42501');
select throws_ok($$select count(*) from public.stage_words$$,  '42501', null, '§6 anon: stage_words → 42501');
select throws_ok($$select count(*) from public.sentences$$,    '42501', null, '§6 anon: sentences → 42501');
select throws_ok($$select count(*) from public.game_types$$,   '42501', null, '§6 anon: game_types → 42501');
select throws_ok($$select count(*) from public.achievements$$, '42501', null, '§6 anon: achievements → 42501');
select tests.clear_auth();

-- ================================================================ aluno (A, B e banido veem o mesmo: só publicado)
-- Fixture: L1 publicado (S1, S2 publicadas; S3 não), L2 não publicado (S4 publicada) → visíveis: 1 nível, 2 etapas,
-- 39 palavras publicadas, 30 stage_words (S1 20 + S2 10), 10 frases.
select tests.authenticate_as('A');
select results_eq($$select code from public.levels order by code$$, $$values ('L1'::text)$$, 'SR-DA-45 dono: só nível publicado');
select set_eq($$select key from public.stages$$, array['l1-s01','l1-s02'], 'SR-DA-45 dono: só etapas publicadas de nível publicado (S3 e S4 invisíveis)');
select is((select count(*) from public.words), 39::bigint, 'SR-DA-45 dono: só palavras publicadas (tw40 invisível)');
select is((select count(*) from public.words where key = 'tw40'), 0::bigint, 'SR-DA-45 palavra com published = false → 0 linhas');
select is((select count(*) from public.stage_words), 30::bigint, '§6 dono: stage_words só de etapa e palavra visíveis');
select is((select count(*) from public.sentences), 10::bigint, '§6 dono: frases publicadas de etapas visíveis');
select is((select count(*) from public.game_types), 12::bigint, '§6 dono: lê game_types');
select is((select count(*) from public.achievements), 10::bigint, '§6 dono: lê achievements');
select throws_ok($$insert into public.levels (code, position, cefr, title, published) values ('L9', 9, 'A1', 'Hack', true)$$, '42501', null,
                 'SR-DA-13 aluno: INSERT levels → violação de RLS (42501)');
select throws_ok($$insert into public.words (key, en, pt, part_of_speech, example_en, example_pt, distractors_en, distractors_pt, crossword_clue)
                   values ('hack', 'hack', 'hack', 'noun', 'x', 'x', array['a','b','c'], array['a','b','c'], 'pista')$$, '42501', null,
                 'SR-DA-13 aluno: INSERT words → 42501');
select throws_ok($$insert into public.achievements (code, title_pt, description_pt, sort_order) values ('hack', 'h', 'h', 99)$$, '42501', null,
                 'SR-DA-13 aluno: INSERT achievements → 42501');
select is(tests.rowcount($$update public.words set en = 'hacked'$$), 0, 'SR-DA-45 aluno: UPDATE words → 0 linhas');
select is(tests.rowcount($$update public.game_types set min_seconds = 0$$), 0, 'SR-DA-13 aluno: UPDATE game_types (antifraude) → 0 linhas');
select is(tests.rowcount($$update public.stages set published = true$$), 0, 'SR-DA-13 aluno: UPDATE stages → 0 linhas');
select is(tests.rowcount($$delete from public.stage_words$$), 0, 'SR-DA-13 aluno: DELETE stage_words → 0 linhas');
select is(tests.rowcount($$delete from public.sentences$$), 0, 'SR-DA-13 aluno: DELETE sentences → 0 linhas');
select is(tests.rowcount($$delete from public.levels$$), 0, 'SR-DA-13 aluno: DELETE levels → 0 linhas');
select is(tests.rowcount($$delete from public.achievements$$), 0, 'SR-DA-13 aluno: DELETE achievements → 0 linhas');
select tests.clear_auth();
select is(tests.sys_count($$select count(*) from public.words where en = 'hacked'$$), 0::bigint, 'SR-DA-45 conteúdo inalterado após tentativas do aluno');
select is(tests.sys_count($$select count(*) from public.game_types where min_seconds = 0$$), 0::bigint, 'SR-DA-13 game_types inalterado');

select tests.authenticate_as('B');
select results_eq($$select (select count(*) from public.levels), (select count(*) from public.stages), (select count(*) from public.words),
                          (select count(*) from public.stage_words), (select count(*) from public.sentences), (select count(*) from public.game_types),
                          (select count(*) from public.achievements)$$,
                  $$values (1::bigint, 2::bigint, 39::bigint, 30::bigint, 10::bigint, 12::bigint, 10::bigint)$$,
                  '§6 outro aluno: = dono nas 7 tabelas de conteúdo (levels, stages, words, stage_words, sentences, game_types, achievements)');
select tests.clear_auth();

select tests.authenticate_as('BAN');
select results_eq($$select (select count(*) from public.levels), (select count(*) from public.stages), (select count(*) from public.words),
                          (select count(*) from public.stage_words), (select count(*) from public.sentences), (select count(*) from public.game_types),
                          (select count(*) from public.achievements)$$,
                  $$values (1::bigint, 2::bigint, 39::bigint, 30::bigint, 10::bigint, 12::bigint, 10::bigint)$$,
                  '§6 banido: = aluno nas 7 tabelas de conteúdo');
select is(tests.rowcount($$update public.words set en = 'x'$$), 0, '§6 banido: UPDATE words → 0 linhas');
select tests.clear_auth();

-- ================================================================ admin: lê tudo, escreve, auditado
select tests.authenticate_as('ADM');
select is((select count(*) from public.levels), 2::bigint, '§6 admin: todos os níveis (inclusive não publicado)');
select is((select count(*) from public.stages), 4::bigint, '§6 admin: todas as etapas');
select is((select count(*) from public.words), 40::bigint, '§6 admin: todas as palavras');
select is((select count(*) from public.stage_words), 38::bigint, '§6 admin: todos os stage_words');
select is((select count(*) from public.sentences), 10::bigint, '§6 admin: todas as frases');
select is((select count(*) from public.game_types), 12::bigint, '§6 admin: game_types');
select is((select count(*) from public.achievements), 10::bigint, '§6 admin: achievements');
select lives_ok($$insert into public.levels (code, position, cefr, title, published) values ('L9', 9, 'B1', 'Nivel admin', false)$$, '§6 admin: INSERT levels');
select lives_ok($$update public.words set pt = 'maçã' where key = 'tw01'$$, '§6 admin: UPDATE words');
select lives_ok($$delete from public.sentences where key = 'ts15'$$, '§6 admin: DELETE sentences');
select lives_ok($$update public.game_types set min_seconds = 12 where code = 'memory'$$, '§6 admin: UPDATE game_types');
select tests.clear_auth();
select is(tests.sys_count(format($$select count(*) from public.audit_log where action = 'levels.insert' and actor_id = %L and target_type = 'levels'$$, tests.uid('ADM'))),
          1::bigint, '§5.5 INSERT de conteúdo pelo admin auditado (levels.insert, actor = admin)');
select is(tests.sys_value(format($$select details #>> '{changes,pt,1}' from public.audit_log where action = 'words.update' and actor_id = %L$$, tests.uid('ADM'))),
          'maçã', '§5.5 UPDATE auditado com o diff (words.update)');
select is(tests.sys_count(format($$select count(*) from public.audit_log where action = 'sentences.delete' and actor_id = %L$$, tests.uid('ADM'))),
          1::bigint, '§5.5 DELETE auditado (sentences.delete)');
select is(tests.sys_count(format($$select count(*) from public.audit_log where action = 'game_types.update' and target_id = 'memory' and actor_id = %L$$, tests.uid('ADM'))),
          1::bigint, '§5.5 UPDATE de game_types auditado');
select is(tests.sys_count($$select count(*) from public.audit_log where action = 'levels.insert' and actor_id is null$$), 0::bigint,
          '§5.5 seed/import como postgres não audita (auth.uid() nulo)');

-- despublicar: invisível ao aluno, visível ao admin
select tests.authenticate_as('ADM');
select lives_ok($$select public.admin_set_published('stage', tests.stage('l1-s02'), false)$$, '§6 admin despublica S2');
select is((select count(*) from public.stages where key = 'l1-s02'), 1::bigint, 'SR-DA-45 etapa despublicada continua visível ao admin');
select tests.clear_auth();
select tests.authenticate_as('A');
select is((select count(*) from public.stages where key = 'l1-s02'), 0::bigint, 'SR-DA-45 etapa despublicada invisível ao aluno');
select is((select count(*) from public.stage_words where stage_id = tests.stage('l1-s02')), 0::bigint, 'SR-DA-45 stage_words de etapa despublicada invisíveis');
select is((select count(*) from public.sentences where stage_id = tests.stage('l1-s02')), 0::bigint, 'SR-DA-45 frases de etapa despublicada invisíveis');
select tests.clear_auth();
select tests.authenticate_as('ADM');
select lives_ok($$select public.admin_set_published('level', tests.level('L1'), false)$$, '§6 admin despublica o nível L1');
select tests.clear_auth();
select tests.authenticate_as('A');
select is((select count(*) from public.stages), 0::bigint, 'SR-DA-45 nível despublicado esconde as etapas');
select is((select count(*) from public.levels), 0::bigint, 'SR-DA-45 nível despublicado invisível');
select tests.clear_auth();

select * from finish();
rollback;
