-- 80 · Cruzadas pré-geradas e compatibilidade etapa × jogo (O1-DA-02.1; conteudo.md §7, §13 P7/P8;
-- migration 20261101120000_content_games.sql). Dados sintéticos: tests.seed_content() + inserts próprios como postgres.
begin;
\ir _helpers/helpers.psql
select * from no_plan();

-- ================================================================ helpers deste arquivo (só postgres)
-- Palavra publicada com chave aleatória (campos irrelevantes com valores válidos).
create function tests.mk_word(p_en text, p_pt text default 'casa', p_emoji text default null,
                              p_example text default 'Nothing to see here.', p_published boolean default true)
returns uuid language plpgsql set search_path = '' as $$
declare
  v uuid;
begin
  insert into public.words (key, en, pt, part_of_speech, emoji, example_en, example_pt, distractors_en, distractors_pt,
                            crossword_clue, published)
  values ('t80-' || substr(md5(gen_random_uuid()::text), 1, 12), p_en, p_pt, 'noun', p_emoji, p_example, 'Exemplo.',
          array['zzq1', 'zzq2', 'zzq3'], array['yyq1', 'yyq2', 'yyq3'], 'A test clue', p_published)
  returning id into v;
  return v;
end;
$$;

-- Substitui as palavras da etapa por [{en, pt?, emoji?, ex?, pub?}] (a cascata apaga as entries da etapa).
create function tests.put_words(p_stage_key text, p_words jsonb)
returns void language plpgsql set search_path = '' as $$
declare
  v_stage uuid := tests.stage(p_stage_key);
  r record;
begin
  delete from public.stage_words where stage_id = v_stage;
  for r in select x.v, x.o from jsonb_array_elements(p_words) with ordinality as x(v, o) loop
    insert into public.stage_words (stage_id, word_id, position)
    values (v_stage,
            tests.mk_word(r.v ->> 'en', coalesce(r.v ->> 'pt', 'casa'), r.v ->> 'emoji',
                          coalesce(r.v ->> 'ex', 'Nothing to see here.'), coalesce((r.v ->> 'pub')::boolean, true)),
            r.o);
  end loop;
end;
$$;

create function tests.apt(p_stage_key text, p_game text)
returns integer language sql stable set search_path = '' as $$
  select c.apt from public.stage_game_compat(array[tests.stage(p_stage_key)]) c where c.game_type = p_game;
$$;

-- Uma palavra só na etapa-rascunho l3-s01 → apt (0 ou 1) do jogo.
create function tests.apt_word(p_game text, p_en text, p_pt text default 'casa', p_emoji text default null,
                               p_example text default 'Nothing to see here.')
returns integer language plpgsql set search_path = '' as $$
begin
  perform tests.put_words('l3-s01', jsonb_build_array(jsonb_build_object('en', p_en, 'pt', p_pt, 'emoji', p_emoji, 'ex', p_example)));
  return tests.apt('l3-s01', p_game);
end;
$$;

-- Frases publicadas da etapa-rascunho l3-s02 → apt de sentence_order.
create function tests.apt_sentences(variadic p_en text[])
returns integer language plpgsql set search_path = '' as $$
declare
  v_stage uuid := tests.stage('l3-s02');
  i integer;
begin
  delete from public.sentences where stage_id = v_stage;
  for i in 1 .. cardinality(p_en) loop
    insert into public.sentences (key, stage_id, position, en, pt, published)
    values ('t80-x-' || substr(md5(gen_random_uuid()::text), 1, 12), v_stage, i, p_en[i], 'Frase.', true);
  end loop;
  return tests.apt('l3-s02', 'sentence_order');
end;
$$;

-- 'cat:1:across:0:0,cow:1:down:0:0' → entries da etapa (palavra achada pelo en entre as palavras da etapa).
create function tests.put_cw(p_stage_key text, p_spec text)
returns void language plpgsql set search_path = '' as $$
declare
  v_stage uuid := tests.stage(p_stage_key);
begin
  delete from public.stage_crossword_entries where stage_id = v_stage;
  insert into public.stage_crossword_entries (stage_id, word_id, number, direction, start_row, start_col)
  select v_stage,
         (select sw.word_id from public.stage_words sw join public.words w on w.id = sw.word_id
           where sw.stage_id = v_stage and w.en = split_part(t, ':', 1)),
         split_part(t, ':', 2)::smallint, split_part(t, ':', 3), split_part(t, ':', 4)::smallint, split_part(t, ':', 5)::smallint
    from unnest(string_to_array(p_spec, ',')) as t;
end;
$$;

-- Layout da etapa em texto: 'R x C | en:number:direction:row:col:length,…' (null quando inválido).
create function tests.cw_str(p_stage_key text)
returns text language sql stable set search_path = '' as $$
  select (l ->> 'rows') || 'x' || (l ->> 'cols') || ' | ' ||
         (select string_agg(w.en || ':' || (e ->> 'number') || ':' || (e ->> 'direction') || ':' || (e ->> 'start_row') || ':'
                            || (e ->> 'start_col') || ':' || (e ->> 'length'), ',' order by o)
            from jsonb_array_elements(l -> 'entries') with ordinality as x(e, o)
            join public.words w on w.id = (e ->> 'word_id')::uuid)
    from (select public.stage_crossword_layout(tests.stage(p_stage_key)) as l) q;
$$;

-- ================================================================ fixture
-- seed_content: L1 publicado (S1 l1-s01: tw01..tw20 'word1'.., 5 frases; S2 l1-s02: tw21..tw30, 5 frases; S3 l1-s03 não
-- publicada), L2 não publicado. Aqui: L3 não publicado com etapas-rascunho l3-s01 (aptidão por palavra), l3-s02 (frases)
-- e l3-s05 (cruzadas); S2 ganha 5 palavras A–Z e o layout BASE5.
-- BASE5 (5 × 4):  C A T . / O . E . / W H A T / . . . O / . . . P
do $$
declare
  v_l3 uuid;
begin
  perform tests.seed_content();
  perform tests.create_user('A');
  perform tests.create_user('B');
  perform tests.create_user('ADM');
  perform tests.make_admin('ADM');

  insert into public.levels (code, position, cefr, title, published) values ('L3', 3, 'A2', 'Nivel teste 3', false) returning id into v_l3;
  insert into public.stages (level_id, key, position, title, published) values
    (v_l3, 'l3-s01', 1, 'Rascunho palavras', true), (v_l3, 'l3-s02', 2, 'Rascunho frases', true),
    (v_l3, 'l3-s05', 5, 'Rascunho cruzadas', true);

  perform tests.put_words('l3-s05', '[{"en":"cat"},{"en":"cow"},{"en":"tea"},{"en":"what"},{"en":"top"},{"en":"pig"},{"en":"gum"},
                                     {"en":"arm"},{"en":"piglet"},{"en":"ten"},{"en":"ox"},{"en":"pancakes"}]'::jsonb);

  update public.words set en = v.en
    from (values ('tw21', 'cat'), ('tw22', 'what'), ('tw23', 'cow'), ('tw24', 'tea'), ('tw25', 'top')) as v(key, en)
   where words.key = v.key;
  perform tests.put_cw('l1-s02', 'cat:1:across:0:0,what:3:across:2:0,cow:1:down:0:0,tea:2:down:0:2,top:4:down:2:3');
  perform tests.put_cw('l1-s03', 'word31:1:across:0:0,word32:1:down:0:0');   -- etapa não publicada (RLS)
end $$;

-- ================================================================ game_types.min_apt
select col_not_null('public', 'game_types', 'min_apt', 'min_apt é NOT NULL');
select col_type_is('public', 'game_types', 'min_apt', 'smallint', 'min_apt é smallint');
select results_eq($$select code, min_apt::int from public.game_types order by sort_order$$,
  $$values ('memory'::text, 6), ('word_search', 4), ('hangman', 4), ('scramble', 4), ('match_pairs', 5), ('quick_quiz', 4),
           ('fill_blank', 3), ('picture_word', 4), ('crossword', 5), ('sentence_order', 3), ('true_false', 4), ('type_translation', 4)$$,
  'conteudo §7 min_apt ("mín. para sortear") dos 12 jogos');
select throws_ok($$update public.game_types set min_apt = 0 where code = 'memory'$$, '23514', null, 'min_apt 0 → CHECK 1..30');
select throws_ok($$update public.game_types set min_apt = 31 where code = 'memory'$$, '23514', null, 'min_apt 31 → CHECK 1..30');

-- ================================================================ stage_crossword_entries: estrutura e constraints
select has_pk('public', 'stage_crossword_entries', 'PK (stage_id, word_id)');
select col_is_pk('public', 'stage_crossword_entries', array['stage_id', 'word_id'], 'PK = (stage_id, word_id)');
select fk_ok('public', 'stage_crossword_entries', array['stage_id', 'word_id'], 'public', 'stage_words', array['stage_id', 'word_id'],
             'FK (stage_id, word_id) → stage_words');
select col_type_is('public', 'stage_crossword_entries', 'created_at', 'timestamp with time zone', 'created_at timestamptz');
select hasnt_column('public', 'stage_crossword_entries', 'updated_at', 'sem updated_at');
select throws_ok($$insert into public.stage_crossword_entries (stage_id, word_id, number, direction, start_row, start_col)
                   values (tests.stage('l1-s02'), tests.word('tw26'), 9, 'diagonal', 6, 0)$$, '23514', null, 'direction fora de across/down → 23514');
select throws_ok($$insert into public.stage_crossword_entries (stage_id, word_id, number, direction, start_row, start_col)
                   values (tests.stage('l1-s02'), tests.word('tw26'), 0, 'across', 6, 0)$$, '23514', null, 'number 0 → 23514');
select throws_ok($$insert into public.stage_crossword_entries (stage_id, word_id, number, direction, start_row, start_col)
                   values (tests.stage('l1-s02'), tests.word('tw26'), 31, 'across', 6, 0)$$, '23514', null, 'number 31 → 23514');
select throws_ok($$insert into public.stage_crossword_entries (stage_id, word_id, number, direction, start_row, start_col)
                   values (tests.stage('l1-s02'), tests.word('tw26'), 9, 'across', 7, 0)$$, '23514', null, 'start_row 7 → 23514');
select throws_ok($$insert into public.stage_crossword_entries (stage_id, word_id, number, direction, start_row, start_col)
                   values (tests.stage('l1-s02'), tests.word('tw26'), 9, 'across', 0, -1)$$, '23514', null, 'start_col -1 → 23514');
select throws_ok($$insert into public.stage_crossword_entries (stage_id, word_id, number, direction, start_row, start_col)
                   values (tests.stage('l1-s02'), tests.word('tw26'), 1, 'across', 6, 0)$$, '23505', null, 'number + direction repetidos na etapa → 23505');
select throws_ok($$insert into public.stage_crossword_entries (stage_id, word_id, number, direction, start_row, start_col)
                   values (tests.stage('l1-s02'), tests.word('tw26'), 9, 'across', 0, 0)$$, '23505', null, 'início + direção repetidos na etapa → 23505');
select throws_ok($$insert into public.stage_crossword_entries (stage_id, word_id, number, direction, start_row, start_col)
                   values (tests.stage('l1-s02'), tests.word('tw01'), 9, 'across', 6, 0)$$, '23503', null, 'palavra fora da etapa (sem stage_words) → 23503');

-- ================================================================ RLS
select tests.authenticate_anon();
select throws_ok($$select count(*) from public.stage_crossword_entries$$, '42501', null, 'anon: stage_crossword_entries → 42501');
select throws_ok($$select public.stage_crossword_layout(tests.stage('l1-s02'))$$, '42501', null, 'anon não executa stage_crossword_layout');
select throws_ok($$select * from public.stage_game_compat(array[tests.stage('l1-s02')])$$, '42501', null, 'anon não executa stage_game_compat');
select tests.clear_auth();

select tests.authenticate_as('A');
select is((select count(*) from public.stage_crossword_entries), 5::bigint, 'aluno: só as 5 entries da etapa publicada (S2)');
select is((select count(*) from public.stage_crossword_entries where stage_id = tests.stage('l1-s03')), 0::bigint,
          'aluno: entries de etapa não publicada invisíveis');
select is((select count(*) from public.stage_crossword_entries where stage_id = tests.stage('l3-s05')), 0::bigint,
          'aluno: entries de nível não publicado invisíveis');
select throws_ok($$insert into public.stage_crossword_entries (stage_id, word_id, number, direction, start_row, start_col)
                   values (tests.stage('l1-s02'), tests.word('tw26'), 9, 'across', 6, 0)$$, '42501', null, 'aluno: INSERT → 42501 (RLS)');
select is(tests.rowcount($$update public.stage_crossword_entries set number = 30$$), 0, 'aluno: UPDATE → 0 linhas');
select is(tests.rowcount($$delete from public.stage_crossword_entries$$), 0, 'aluno: DELETE → 0 linhas');
select throws_ok($$select public.stage_crossword_layout(tests.stage('l1-s02'))$$, '42501', null, 'aluno não executa stage_crossword_layout (interna)');
select throws_ok($$select * from public.stage_game_compat(array[tests.stage('l1-s02')])$$, '42501', null, 'aluno não executa stage_game_compat (interna)');
select tests.clear_auth();
select is(tests.sys_count($$select count(*) from public.stage_crossword_entries where number = 30$$), 0::bigint, 'entries inalteradas após tentativas do aluno');

select tests.authenticate_as('B');
select is((select count(*) from public.stage_crossword_entries), 5::bigint, 'outro aluno: = dono (5)');
select tests.clear_auth();

select tests.authenticate_as('ADM');
select is((select count(*) from public.stage_crossword_entries), 7::bigint, 'admin: todas as entries (inclusive etapa não publicada)');
select lives_ok($$insert into public.stage_crossword_entries (stage_id, word_id, number, direction, start_row, start_col)
                  values (tests.stage('l1-s02'), tests.word('tw26'), 9, 'across', 6, 0)$$, 'admin: INSERT');
select lives_ok($$update public.stage_crossword_entries set number = 8 where word_id = tests.word('tw26')$$, 'admin: UPDATE');
select lives_ok($$delete from public.stage_crossword_entries where word_id = tests.word('tw26')$$, 'admin: DELETE');
select tests.clear_auth();
select is(tests.sys_count(format($$select count(*) from public.audit_log where actor_id = %L and target_type = 'stage_crossword_entries'
                                    and target_id = %L and action in ('stage_crossword_entries.insert', 'stage_crossword_entries.update',
                                                                      'stage_crossword_entries.delete')$$,
                                 tests.uid('ADM'), tests.stage('l1-s02')::text || ':' || tests.word('tw26')::text)),
          3::bigint, 'escritas do admin auditadas (insert/update/delete, target stage_id:word_id)');
select is(tests.sys_value(format($$select details #>> '{changes,number,1}' from public.audit_log
                                    where action = 'stage_crossword_entries.update' and actor_id = %L$$, tests.uid('ADM'))),
          '8', 'UPDATE auditado com o diff');
select is(tests.sys_count($$select count(*) from public.audit_log where target_type = 'stage_crossword_entries' and actor_id is null$$),
          0::bigint, 'import como postgres não audita');

-- palavra despublicada → entry invisível ao aluno
update public.words set published = false where key = 'tw25';
select tests.authenticate_as('A');
select is((select count(*) from public.stage_crossword_entries), 4::bigint, 'aluno: entry de palavra despublicada invisível');
select tests.clear_auth();
update public.words set published = true where key = 'tw25';

-- ================================================================ stage_crossword_layout
select is(tests.cw_str('l1-s02'), '5x4 | cat:1:across:0:0:3,what:3:across:2:0:4,cow:1:down:0:0:3,tea:2:down:0:2:3,top:4:down:2:3:3',
          'layout válido: rows/cols = maior linha/coluna + 1; across antes de down, por number; length = char_length(en)');
select is((select array_agg(k order by k) from jsonb_object_keys(public.stage_crossword_layout(tests.stage('l1-s02'))) k),
          array['cols', 'entries', 'rows'], 'layout: chaves rows, cols, entries');
select is((select array_agg(k order by k) from jsonb_object_keys(public.stage_crossword_layout(tests.stage('l1-s02')) -> 'entries' -> 0) k),
          array['direction', 'length', 'number', 'start_col', 'start_row', 'word_id'], 'entry: word_id, number, direction, start_row, start_col, length');
select is(public.stage_crossword_layout(tests.stage('l1-s01')), null, 'etapa sem entries → null');

select tests.put_cw('l3-s05', 'cat:1:across:0:0,what:3:across:2:0,cow:1:down:0:0,tea:2:down:0:2,top:4:down:2:3');
select is(tests.cw_str('l3-s05'), '5x4 | cat:1:across:0:0:3,what:3:across:2:0:4,cow:1:down:0:0:3,tea:2:down:0:2:3,top:4:down:2:3:3',
          'a) 5 entries → válido');
select tests.put_cw('l3-s05', 'cat:1:across:0:0,what:3:across:2:0,cow:1:down:0:0,tea:2:down:0:2');
select is(tests.cw_str('l3-s05'), null, 'a) 4 entries → null');
select tests.put_cw('l3-s05', 'cat:1:across:0:0,what:3:across:2:0,cow:1:down:0:0,tea:2:down:0:2,top:4:down:2:3,pig:5:across:4:3,gum:6:down:4:5');
select is(tests.cw_str('l3-s05'),
          '7x6 | cat:1:across:0:0:3,what:3:across:2:0:4,pig:5:across:4:3:3,cow:1:down:0:0:3,tea:2:down:0:2:3,top:4:down:2:3:3,gum:6:down:4:5:3',
          'a) 7 entries → válido (7 × 6)');
select tests.put_cw('l3-s05', 'cat:1:across:0:0,what:3:across:2:0,cow:1:down:0:0,tea:2:down:0:2,top:4:down:2:3,pig:5:across:4:3,gum:6:down:4:5,arm:7:across:6:3');
select is(tests.cw_str('l3-s05'), null, 'a) 8 entries → null');

select tests.put_cw('l3-s05', 'cat:1:across:0:0,what:3:across:2:0,cow:1:down:0:0,tea:2:down:0:2,top:4:down:2:3');
update public.words set published = false where id = (select sw.word_id from public.stage_words sw join public.words w on w.id = sw.word_id
                                                       where sw.stage_id = tests.stage('l3-s05') and w.en = 'top');
select is(tests.cw_str('l3-s05'), null, 'b) palavra despublicada → null');
update public.words set published = true where id = (select sw.word_id from public.stage_words sw join public.words w on w.id = sw.word_id
                                                      where sw.stage_id = tests.stage('l3-s05') and w.en = 'top');
select isnt(tests.cw_str('l3-s05'), null, 'b) republicada → válido de novo');

select tests.put_cw('l3-s05', 'cat:1:across:0:0,what:3:across:2:0,cow:1:down:0:0,tea:2:down:0:2,top:4:down:2:3,pancakes:5:across:4:3');
select is(tests.cw_str('l3-s05'), null, 'b) palavra com 8 letras → null');
select tests.put_cw('l3-s05', 'cat:1:across:0:0,what:3:across:2:0,cow:1:down:0:0,tea:2:down:0:2,top:4:down:2:3,ox:5:across:1:0');
select is(tests.cw_str('l3-s05'), null, 'b) palavra com 2 letras (cruza e cabe) → null');

select tests.put_cw('l3-s05', 'cat:1:across:0:0,what:3:across:2:0,cow:1:down:0:0,tea:2:down:0:2,top:4:down:2:3,piglet:5:across:4:3');
select is(tests.cw_str('l3-s05'), null, 'c) fora da grade (across: start_col 3 + 6 > 7) → null');

select tests.put_cw('l3-s05', 'cat:1:across:0:0,what:3:across:2:0,cow:1:down:0:0,tea:2:down:0:2,top:4:down:2:3,ten:2:across:0:2');
select is(tests.cw_str('l3-s05'), null, 'd) duas entries across na mesma célula (letras iguais) → null');

select tests.put_cw('l3-s05', 'cat:1:across:0:0,what:3:across:2:0,cow:1:down:0:0,tea:2:down:0:2,top:4:down:2:3');
update public.words set en = 'whet' where id = (select sw.word_id from public.stage_words sw join public.words w on w.id = sw.word_id
                                                 where sw.stage_id = tests.stage('l3-s05') and w.en = 'what');
select is(tests.cw_str('l3-s05'), null, 'e) letra conflitante no cruzamento (admin mudou what → whet) → null');
update public.words set en = 'what' where id = (select sw.word_id from public.stage_words sw join public.words w on w.id = sw.word_id
                                                 where sw.stage_id = tests.stage('l3-s05') and w.en = 'whet');
update public.words set en = 'WHAT' where id = (select sw.word_id from public.stage_words sw join public.words w on w.id = sw.word_id
                                                 where sw.stage_id = tests.stage('l3-s05') and w.en = 'what');
select isnt(tests.cw_str('l3-s05'), null, 'e) comparação das letras sem diferenciar maiúsculas (WHAT × cat/tea) → válido');

select tests.put_cw('l3-s05', 'cat:1:across:0:0,WHAT:3:across:2:0,cow:1:down:0:0,tea:2:down:0:2,top:4:down:2:3,pig:5:across:6:0');
select is(tests.cw_str('l3-s05'), null, 'f) entry isolada (não cruza nenhuma) → null');

-- ================================================================ stage_game_compat: forma
select is((select count(*) from public.stage_game_compat(array[tests.stage('l1-s01'), tests.stage('l1-s02'), tests.stage('l1-s01'), null,
                                                               gen_random_uuid()])),
          36::bigint, 'uma linha por etapa pedida (distinta, sem null) × 12 jogos ativos');
select is((select count(*) from public.stage_game_compat(array[gen_random_uuid()]) where apt <> 0 or compatible), 0::bigint,
          'etapa inexistente → apt 0 e incompatível em todos');
select is((select count(*) from public.stage_game_compat('{}'::uuid[])), 0::bigint, 'array vazio → 0 linhas');
select results_eq($$select game_type, sort_order::int, apt, min_apt::int, compatible
                      from public.stage_game_compat(array[tests.stage('l1-s01')]) order by sort_order$$,
  $$values ('memory'::text, 1, 20, 6, true), ('word_search', 2, 0, 4, false), ('hangman', 3, 0, 4, false), ('scramble', 4, 0, 4, false),
           ('match_pairs', 5, 20, 5, true), ('quick_quiz', 6, 20, 4, true), ('fill_blank', 7, 0, 3, false), ('picture_word', 8, 0, 4, false),
           ('crossword', 9, 0, 5, false), ('sentence_order', 10, 5, 3, true), ('true_false', 11, 20, 4, true), ('type_translation', 12, 20, 4, true)$$,
  'S1 (word1..word20, pt palavraN, sem emoji, exemplos sem a palavra): apt por jogo e compatible = apt >= min_apt');
select results_eq($$select game_type, apt from public.stage_game_compat(array[tests.stage('l1-s02')])
                     where game_type in ('word_search', 'hangman', 'scramble', 'crossword') order by sort_order$$,
  $$values ('word_search'::text, 5), ('hangman', 5), ('scramble', 5), ('crossword', 5)$$,
  'S2: 5 palavras A–Z e layout de 5 entries → crossword apt 5 (= nº de entries)');

-- ================================================================ aptidão por jogo (fronteiras; etapa-rascunho com 1 palavra)
-- memory: L(en) ≤ 12 e L(pt) ≤ 12
select is(tests.apt_word('memory', 'abcdefghijkl', 'abcdefghijkl'), 1, 'memory: en 12 e pt 12 → apto');
select is(tests.apt_word('memory', 'abcdefghijklm', 'casa'), 0, 'memory: en 13 → não');
select is(tests.apt_word('memory', 'cat', 'abcdefghijklm'), 0, 'memory: pt 13 → não');
-- word_search: LETRAS e 3 ≤ L(en) ≤ 7
select is(tests.apt_word('word_search', 'kitchen'), 1, 'word_search: 7 letras → apto');
select is(tests.apt_word('word_search', 'Kitchen'), 1, 'word_search: maiúscula é letra → apto');
select is(tests.apt_word('word_search', 'kitchens'), 0, 'word_search: 8 letras → não');
select is(tests.apt_word('word_search', 'cat'), 1, 'word_search: 3 letras → apto');
select is(tests.apt_word('word_search', 'ox'), 0, 'word_search: 2 letras → não');
select is(tests.apt_word('word_search', 'ice cream'), 0, 'word_search: ice cream (espaço) → não');
select is(tests.apt_word('word_search', 'café'), 0, 'word_search: letra acentuada não é A–Z → não');
-- hangman: LETRAS e 3 ≤ L(en) ≤ 10
select is(tests.apt_word('hangman', 'basketball'), 1, 'hangman: 10 letras → apto');
select is(tests.apt_word('hangman', 'basketballs'), 0, 'hangman: 11 letras → não');
select is(tests.apt_word('hangman', 'ox'), 0, 'hangman: 2 letras → não');
select is(tests.apt_word('hangman', 'T-shirt'), 0, 'hangman: hífen → não');
-- scramble: LETRAS, 3 ≤ L(en) ≤ 8, ≥ 2 letras distintas de lower(en)
select is(tests.apt_word('scramble', 'sandwich'), 1, 'scramble: 8 letras → apto');
select is(tests.apt_word('scramble', 'sandwiche'), 0, 'scramble: 9 letras → não');
select is(tests.apt_word('scramble', 'aaa'), 0, 'scramble: aaa (1 letra distinta) → não');
select is(tests.apt_word('scramble', 'Aaa'), 0, 'scramble: Aaa (lower → 1 letra distinta) → não');
select is(tests.apt_word('scramble', 'aab'), 1, 'scramble: aab (2 distintas) → apto');
select is(tests.apt_word('scramble', 'ox'), 0, 'scramble: 2 letras → não');
-- match_pairs: nº de valores distintos de lower(pt) entre as palavras com L(en) ≤ 16 e L(pt) ≤ 16
select tests.put_words('l3-s01', '[{"en":"house","pt":"casa"},{"en":"home","pt":"Casa"},{"en":"dog","pt":"cão"}]'::jsonb);
select is(tests.apt('l3-s01', 'match_pairs'), 2, 'match_pairs: 2 pt iguais (casa/Casa) contam 1 → 2');
select tests.put_words('l3-s01', '[{"en":"abcdefghijklmnop","pt":"abcdefghijklmnop"},{"en":"abcdefghijklmnopq","pt":"um"},{"en":"x","pt":"abcdefghijklmnopq"}]'::jsonb);
select is(tests.apt('l3-s01', 'match_pairs'), 1, 'match_pairs: 16/16 conta; en 17 ou pt 17 não');
select tests.put_words('l3-s01', '[{"en":"cat","pt":"gato"},{"en":"dog","pt":"cão","pub":false}]'::jsonb);
select is(tests.apt('l3-s01', 'memory'), 1, 'palavra não publicada não conta');
-- quick_quiz e true_false: L(en) ≤ 24 e L(pt) ≤ 24
select is(tests.apt_word('quick_quiz', repeat('a', 24), repeat('b', 24)), 1, 'quick_quiz: 24/24 → apto');
select is(tests.apt_word('quick_quiz', repeat('a', 25), 'casa'), 0, 'quick_quiz: en 25 → não');
select is(tests.apt_word('quick_quiz', 'cat', repeat('b', 25)), 0, 'quick_quiz: pt 25 → não');
select is(tests.apt_word('true_false', repeat('a', 24), repeat('b', 24)), 1, 'true_false: 24/24 → apto');
select is(tests.apt_word('true_false', repeat('a', 25), 'casa'), 0, 'true_false: en 25 → não');
select is(tests.apt_word('true_false', 'cat', repeat('b', 25)), 0, 'true_false: pt 25 → não');
-- fill_blank: L(example_en) ≤ 80 e en exatamente 1 vez como palavra inteira, sem diferenciar maiúsculas
select is(tests.apt_word('fill_blank', 'run', 'correr', null, 'I run every day.'), 1, 'fill_blank: 1 ocorrência → apto');
select is(tests.apt_word('fill_blank', 'run', 'correr', null, 'Run, run, run!'), 0, 'fill_blank: 3 ocorrências → não');
select is(tests.apt_word('fill_blank', 'run', 'correr', null, 'I run and you run.'), 0, 'fill_blank: 2 ocorrências → não');
select is(tests.apt_word('fill_blank', 'run', 'correr', null, 'I walk every day.'), 0, 'fill_blank: 0 ocorrências → não');
select is(tests.apt_word('fill_blank', 'run', 'correr', null, 'He runs every day.'), 0, 'fill_blank: runs não casa run');
select is(tests.apt_word('fill_blank', 'run', 'correr', null, 'Run every day.'), 1, 'fill_blank: Run (maiúscula) casa run');
select is(tests.apt_word('fill_blank', 'run', 'correr', null, 'I run.' || repeat('x', 74)), 1, 'fill_blank: exemplo com 80 caracteres → apto');
select is(tests.apt_word('fill_blank', 'run', 'correr', null, 'I run.' || repeat('x', 75)), 0, 'fill_blank: exemplo com 81 caracteres → não');
select is(tests.apt_word('fill_blank', 'ice cream', 'sorvete', null, 'I like ice cream.'), 1, 'fill_blank: en com espaço');
select is(tests.apt_word('fill_blank', 'T-shirt', 'camiseta', null, 'My t-shirt is red.'), 1, 'fill_blank: en com hífen');
select is(tests.apt_word('fill_blank', 'don''t', 'não', null, 'I don''t know.'), 1, 'fill_blank: en com apóstrofo');
select is(tests.apt_word('fill_blank', 'Mr.', 'Sr.', null, 'Mr. Smith is here.'), 1, 'fill_blank: en com ponto (escapado)');
select is(tests.apt_word('fill_blank', 'Mr.', 'Sr.', null, 'Mrs Smith is here.'), 0, 'fill_blank: ponto não é curinga (Mrs não casa Mr.)');
-- picture_word: emoji não nulo e L(en) ≤ 16
select is(tests.apt_word('picture_word', 'apple', 'maçã', '1f34e'), 1, 'picture_word: com emoji → apto');
select is(tests.apt_word('picture_word', 'apple', 'maçã', null), 0, 'picture_word: sem emoji → não');
select is(tests.apt_word('picture_word', repeat('a', 16), 'maçã', '1f34e'), 1, 'picture_word: en 16 → apto');
select is(tests.apt_word('picture_word', repeat('a', 17), 'maçã', '1f34e'), 0, 'picture_word: en 17 → não');
-- type_translation: L(en) ≤ 20
select is(tests.apt_word('type_translation', repeat('a', 20)), 1, 'type_translation: en 20 → apto');
select is(tests.apt_word('type_translation', repeat('a', 21)), 0, 'type_translation: en 21 → não');
-- sentence_order: frases publicadas, L(en) ≤ 60 e 3..8 blocos (sem 1 pontuação final .?!; separado por espaço)
select is(tests.apt_sentences('I like it.'), 1, 'sentence_order: 3 blocos → apta');
select is(tests.apt_sentences('I run.'), 0, 'sentence_order: 2 blocos → não');
select is(tests.apt_sentences('a b c d e f g h.'), 1, 'sentence_order: 8 blocos → apta');
select is(tests.apt_sentences('a b c d e f g h i.'), 0, 'sentence_order: 9 blocos → não');
select is(tests.apt_sentences('Is it ok?', 'We can go!', 'They are here'), 3, 'sentence_order: ?, ! ou sem pontuação final');
select is(tests.apt_sentences('Stop it.', 'Stop it now.'), 1, 'sentence_order: pontuação final colada não vira bloco (Stop it. = 2 blocos)');
select is(tests.apt_sentences('This is ' || repeat('a', 51) || '.'), 1, 'sentence_order: 60 caracteres → apta');
select is(tests.apt_sentences('This is ' || repeat('a', 52) || '.'), 0, 'sentence_order: 61 caracteres → não');
update public.sentences set published = false where stage_id = tests.stage('l3-s02');
select is(tests.apt('l3-s02', 'sentence_order'), 0, 'sentence_order: frase não publicada não conta');

-- ================================================================ get_stage_content
select tests.authenticate_as('A');
select tests.set('sc1', public.get_stage_content(tests.stage('l1-s01'))::text);
select tests.set('sc1b', public.get_stage_content(tests.stage('l1-s01'))::text);
select results_eq($$select jsonb_array_length(tests.get('sc1')::jsonb -> 'words'), jsonb_array_length(tests.get('sc1')::jsonb -> 'sentences'),
                          jsonb_array_length(tests.get('sc1')::jsonb -> 'game_types'), (tests.get('sc1')::jsonb ->> 'unlocked')::boolean,
                          tests.get('sc1')::jsonb ? 'progress', tests.get('sc1')::jsonb ? 'stage', tests.get('sc1')::jsonb ? 'level'$$,
                  $$values (20, 5, 12, true, true, true, true)$$, 'get_stage_content mantém os campos atuais');
select is(tests.get('sc1')::jsonb -> 'compatible_games',
          '["memory","match_pairs","quick_quiz","sentence_order","true_false","type_translation"]'::jsonb,
          'compatible_games: códigos compatíveis em ordem de sort_order');
select is(tests.get('sc1')::jsonb -> 'game_types' -> 0,
          '{"code":"memory","name_pt":"Jogo da memória","min_items":4,"max_items":10,"uses_sentences":false,"apt":20,"min_apt":6,"compatible":true}'::jsonb,
          'game_types[] ganha apt, min_apt, compatible (memory)');
select is(((tests.get('sc1')::jsonb -> 'game_types' -> 8) - 'name_pt' - 'min_items' - 'max_items' - 'uses_sentences'),
          '{"code":"crossword","apt":0,"min_apt":5,"compatible":false}'::jsonb, 'game_types[] crossword sem layout: apt 0, incompatível');
select is(tests.get('sc1')::jsonb -> 'crossword', 'null'::jsonb, 'crossword = null sem layout válido');
select is(tests.get('sc1')::jsonb -> 'suggested_games', tests.get('sc1b')::jsonb -> 'suggested_games', 'suggested_games estável entre chamadas');
select is(tests.get('sc1')::jsonb -> 'suggested_games',
          to_jsonb(array(select c from unnest(array['memory','match_pairs','quick_quiz','sentence_order','true_false','type_translation']) c
                          order by md5(tests.uid('A')::text || ':' || tests.stage('l1-s01')::text || ':' || c) limit 3)),
          'suggested_games (nada concluído): 3 compatíveis por md5(uid:stage:code)');
select tests.set('sc2', public.get_stage_content(tests.stage('l1-s02'))::text);
select results_eq($$select (tests.get('sc2')::jsonb #>> '{crossword,rows}')::int, (tests.get('sc2')::jsonb #>> '{crossword,cols}')::int,
                          jsonb_array_length(tests.get('sc2')::jsonb #> '{crossword,entries}'),
                          tests.get('sc2')::jsonb #>> '{crossword,entries,0,word_id}', (tests.get('sc2')::jsonb ->> 'unlocked')::boolean$$,
                  $$select 5, 4, 5, tests.word('tw21')::text, false$$, 'crossword = layout da etapa (também em etapa bloqueada)');
select is(tests.get('sc2')::jsonb -> 'compatible_games',
          '["memory","word_search","hangman","scramble","match_pairs","quick_quiz","crossword","sentence_order","true_false","type_translation"]'::jsonb,
          'S2 compatível com cruzadas (layout de 5) e jogos de letras');
select tests.clear_auth();

-- B tem sorteio próprio (mesma regra, outro uid)
select tests.authenticate_as('B');
select is(public.get_stage_content(tests.stage('l1-s01')) -> 'suggested_games',
          to_jsonb(array(select c from unnest(array['memory','match_pairs','quick_quiz','sentence_order','true_false','type_translation']) c
                          order by md5(tests.uid('B')::text || ':' || tests.stage('l1-s01')::text || ':' || c) limit 3)),
          'suggested_games de outro aluno usa o próprio uid no hash');
select tests.clear_auth();

-- jogos já concluídos vêm primeiro, na ordem do array
insert into public.stage_progress (user_id, stage_id, game_types_completed) values (tests.uid('A'), tests.stage('l1-s01'), array['true_false']);
select tests.authenticate_as('A');
select is(public.get_stage_content(tests.stage('l1-s01')) -> 'suggested_games',
          to_jsonb(array['true_false'] || array(select c from unnest(array['memory','match_pairs','quick_quiz','sentence_order','type_translation']) c
                          order by md5(tests.uid('A')::text || ':' || tests.stage('l1-s01')::text || ':' || c) limit 2)),
          'suggested_games começa pelo jogo concluído e completa com os compatíveis restantes');
select tests.clear_auth();
update public.stage_progress set game_types_completed = array['type_translation', 'memory']
 where user_id = tests.uid('A') and stage_id = tests.stage('l1-s01');
select tests.authenticate_as('A');
select is(public.get_stage_content(tests.stage('l1-s01')) -> 'suggested_games',
          to_jsonb(array['type_translation', 'memory'] || array(select c from unnest(array['match_pairs','quick_quiz','sentence_order','true_false']) c
                          order by md5(tests.uid('A')::text || ':' || tests.stage('l1-s01')::text || ':' || c) limit 1)),
          'suggested_games: concluídos na ordem do array (type_translation, memory) + 1 compatível');
select tests.clear_auth();
update public.stage_progress set game_types_completed = array['hangman', 'memory', 'scramble', 'true_false'], completed_at = now()
 where user_id = tests.uid('A') and stage_id = tests.stage('l1-s01');
select tests.authenticate_as('A');
select is(public.get_stage_content(tests.stage('l1-s01')) -> 'suggested_games', '["hangman","memory","scramble"]'::jsonb,
          'suggested_games: no máximo 3 (os 3 primeiros concluídos)');
select tests.clear_auth();

-- ================================================================ get_study_path
select tests.authenticate_as('B');
select tests.set('sp', public.get_study_path()::text);
select is(tests.get('sp')::jsonb #> '{0,stages,0,compatible_games}',
          '["memory","match_pairs","quick_quiz","sentence_order","true_false","type_translation"]'::jsonb, 'get_study_path: compatible_games da S1');
select is(tests.get('sp')::jsonb #> '{0,stages,1,compatible_games}',
          '["memory","word_search","hangman","scramble","match_pairs","quick_quiz","crossword","sentence_order","true_false","type_translation"]'::jsonb,
          'get_study_path: compatible_games da S2');
select results_eq($$select jsonb_array_length(tests.get('sp')::jsonb), jsonb_array_length(tests.get('sp')::jsonb -> 0 -> 'stages'),
                          (tests.get('sp')::jsonb #>> '{0,stages,0,unlocked}')::boolean, tests.get('sp')::jsonb #> '{0,stages,0}' ? 'game_types_completed'$$,
                  $$values (1, 2, true, true)$$, 'get_study_path mantém os campos atuais (só publicados; L3 fora)');
select tests.clear_auth();

-- ================================================================ cascata e jogos inativos
delete from public.stage_words where stage_id = tests.stage('l1-s02') and word_id = tests.word('tw25');
select is(tests.sys_count(format($$select count(*) from public.stage_crossword_entries where stage_id = %L$$, tests.stage('l1-s02'))), 4::bigint,
          'apagar stage_words apaga a entry (cascata)');
select is(public.stage_crossword_layout(tests.stage('l1-s02')), null, 'layout com 4 entries após a cascata → null');

update public.game_types set active = false where code not in ('memory', 'quick_quiz');
select is((select count(*) from public.stage_game_compat(array[tests.stage('l1-s01')])), 2::bigint, 'jogo inativo não aparece em stage_game_compat');
select tests.authenticate_as('B');
select results_eq($$select jsonb_array_length(public.get_stage_content(tests.stage('l1-s01')) -> 'game_types'),
                          public.get_stage_content(tests.stage('l1-s01')) -> 'compatible_games',
                          jsonb_array_length(public.get_stage_content(tests.stage('l1-s01')) -> 'suggested_games')$$,
                  $$values (2, '["memory","quick_quiz"]'::jsonb, 2)$$, 'só jogos ativos; com 2 compatíveis suggested_games tem 2');
select tests.clear_auth();

select * from finish();
rollback;
