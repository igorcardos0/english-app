-- 60 · Helpers puros (gamificacao.md §12.2, §12.5, §12.6; SR-DA-30/31/32/33) — executados como postgres
-- (são funções internas: nenhum papel da API tem EXECUTE, ver 00_schema_privileges).
begin;
\ir _helpers/helpers.psql
select * from no_plan();

-- ---------------------------------------------------------------- Níveis (§12.6)
select is(public.level_for_xp(0),    1, 'N-01 level_for_xp(0) = 1');
select is(public.level_for_xp(99),   1, 'N-02 level_for_xp(99) = 1');
select is(public.level_for_xp(100),  2, 'N-03 level_for_xp(100) = 2');
select is(public.level_for_xp(300),  3, 'N-04 level_for_xp(300) = 3');
select is(public.level_for_xp(600),  4, 'N-05 level_for_xp(600) = 4');
select is(public.level_for_xp(1000), 5, 'N-06 level_for_xp(1000) = 5');
select is(public.xp_for_level(1),  0,    'N-07 xp_for_level(1) = 0');
select is(public.xp_for_level(2),  100,  'N-08 xp_for_level(2) = 100');
select is(public.xp_for_level(3),  300,  'N-09 xp_for_level(3) = 300');
select is(public.xp_for_level(4),  600,  'N-10 xp_for_level(4) = 600');
select is(public.xp_for_level(5),  1000, 'N-11 xp_for_level(5) = 1000');
select is(public.xp_for_level(10), 4500, 'N-12 xp_for_level(10) = 4500');
select is(public.level_for_xp(-5),   1, '§5 XP negativo → nível 1');
select is(public.level_for_xp(null), 1, '§5 XP nulo → nível 1');
select is(public.level_for_xp(4499), 9, '§5 fronteira 4499 → 9');
select is(public.level_for_xp(4500), 10, '§5 fronteira 4500 → 10');
select is((select count(*) from generate_series(1, 30) l where public.level_for_xp(public.xp_for_level(l)) <> l), 0::bigint,
          '§5 level_for_xp(xp_for_level(L)) = L para L = 1..30');

-- ---------------------------------------------------------------- XP da partida (§4)
select is(public.calc_game_xp(8, 10, 2, 10, 1, 20, 5),  18, 'G-01 (puro) 8/2/10 → 18');
select is(public.calc_game_xp(10, 10, 0, 10, 1, 20, 5), 25, 'G-02 (puro) perfeita 10/0/10 → 25');
select is(public.calc_game_xp(15, 15, 1, 10, 1, 20, 5), 20, 'G-03 (puro) 15/1/15 → 20 (cap, sem bônus)');
select is(public.calc_game_xp(20, 20, 0, 10, 1, 20, 5), 25, 'G-04 (puro) 20/0/20 → 25');
select is(public.calc_game_xp(4, 4, 0, 10, 1, 20, 5),   19, 'G-05 (puro) 4/0/4 → 19');
select is(public.calc_game_xp(3, 10, 5, 10, 1, 20, 5),  0,  'G-08 (puro) wrong 5 → 0');

-- ---------------------------------------------------------------- Leitner (§8)
select is(public.leitner_interval_days(1), 1,  '§8 caixa 1 → 1 dia');
select is(public.leitner_interval_days(2), 2,  '§8 caixa 2 → 2 dias');
select is(public.leitner_interval_days(3), 4,  '§8 caixa 3 → 4 dias');
select is(public.leitner_interval_days(4), 7,  '§8 caixa 4 → 7 dias');
select is(public.leitner_interval_days(5), 15, '§8 caixa 5 → 15 dias');
select is(public.leitner_interval_days(0), null::integer, '§8 caixa 0 → null');
select is(public.leitner_interval_days(6), null::integer, '§8 caixa 6 → null');

-- ---------------------------------------------------------------- Sequência (§12.2) — D = 2026-10-29
select results_eq($$select current, longest, freezes, extended, freezes_used from public.streak_next(0, 0, null, 0, date '2026-10-29')$$,
                  $$values (1, 1, 0, true, 0)$$, 'S-01 (0,0,null,0) → (1,1,0,true,0)');
select results_eq($$select current, longest, freezes, extended, freezes_used from public.streak_next(3, 5, date '2026-10-29', 1, date '2026-10-29')$$,
                  $$values (3, 5, 1, false, 0)$$, 'S-02 mesmo dia → inalterado, extended false');
select results_eq($$select current, longest, freezes, extended, freezes_used from public.streak_next(3, 5, date '2026-10-28', 0, date '2026-10-29')$$,
                  $$values (4, 5, 0, true, 0)$$, 'S-03 ontem → current + 1');
select results_eq($$select current, longest, freezes, extended, freezes_used from public.streak_next(4, 4, date '2026-10-27', 1, date '2026-10-29')$$,
                  $$values (5, 5, 0, true, 1)$$, 'S-04 lacuna 1 coberta → consome 1');
select results_eq($$select current, longest, freezes, extended, freezes_used from public.streak_next(4, 4, date '2026-10-26', 2, date '2026-10-29')$$,
                  $$values (5, 5, 0, true, 2)$$, 'S-05 lacuna 2 coberta → consome 2');
select results_eq($$select current, longest, freezes, extended, freezes_used from public.streak_next(4, 9, date '2026-10-26', 1, date '2026-10-29')$$,
                  $$values (1, 9, 1, true, 0)$$, 'S-06 lacuna 2 não coberta → 1, protetor mantido');
select results_eq($$select current, longest, freezes, extended, freezes_used from public.streak_next(6, 6, date '2026-10-28', 0, date '2026-10-29')$$,
                  $$values (7, 7, 1, true, 0)$$, 'S-07 7º dia → ganha protetor');
select results_eq($$select current, longest, freezes, extended, freezes_used from public.streak_next(13, 13, date '2026-10-28', 2, date '2026-10-29')$$,
                  $$values (14, 14, 2, true, 0)$$, 'S-08 máximo 2 protetores');
select results_eq($$select current, longest, freezes, extended, freezes_used from public.streak_next(6, 6, date '2026-10-27', 1, date '2026-10-29')$$,
                  $$values (7, 7, 1, true, 1)$$, 'S-09 lacuna coberta que chega a 7');
select is(public.streak_display(5, date '2026-10-28', 0, date '2026-10-29'), 5, 'S-11 exibida: jogou ontem → 5');
select is(public.streak_display(5, date '2026-10-27', 0, date '2026-10-29'), 0, 'S-12 exibida: anteontem sem protetor → 0');
select is(public.streak_display(5, date '2026-10-27', 1, date '2026-10-29'), 5, 'S-13 exibida: anteontem com 1 protetor → 5');
select is(public.streak_display(5, date '2026-10-29', 0, date '2026-10-29'), 5, '§6 exibida: jogou hoje → current');
select is(public.streak_display(0, null, 2, date '2026-10-29'), 0, '§6 exibida: sem histórico → 0');

-- ---------------------------------------------------------------- Horário (§12.5), Brasília
select is(public.time_window_achievement('2026-10-29 04:59:59'::timestamp at time zone 'America/Sao_Paulo'), null::text,   'H-01 04:59:59 → null');
select is(public.time_window_achievement('2026-10-29 05:00:00'::timestamp at time zone 'America/Sao_Paulo'), 'early-bird', 'H-02 05:00:00 → early-bird');
select is(public.time_window_achievement('2026-10-29 07:59:59'::timestamp at time zone 'America/Sao_Paulo'), 'early-bird', 'H-03 07:59:59 → early-bird');
select is(public.time_window_achievement('2026-10-29 08:00:00'::timestamp at time zone 'America/Sao_Paulo'), null::text,   'H-04 08:00:00 → null');
select is(public.time_window_achievement('2026-10-29 21:59:59'::timestamp at time zone 'America/Sao_Paulo'), null::text,   'H-05 21:59:59 → null');
select is(public.time_window_achievement('2026-10-29 22:00:00'::timestamp at time zone 'America/Sao_Paulo'), 'night-owl-mode', 'H-06 22:00:00 → night-owl-mode');
select is(public.time_window_achievement('2026-10-30 00:00:00'::timestamp at time zone 'America/Sao_Paulo'), 'night-owl-mode', 'H-07 00:00:00 → night-owl-mode');
select is(public.time_window_achievement('2026-10-30 01:59:59'::timestamp at time zone 'America/Sao_Paulo'), 'night-owl-mode', 'H-08 01:59:59 → night-owl-mode');
select is(public.time_window_achievement('2026-10-30 02:00:00'::timestamp at time zone 'America/Sao_Paulo'), null::text,   'H-09 02:00:00 → null');
select is(public.time_window_achievement(timestamptz '2026-10-29 08:30:00+00'), 'early-bird',
          '§2 o fuso é Brasília, não UTC (08:30 UTC = 05:30 BRT → early-bird)');

-- ---------------------------------------------------------------- Dia e período (§2, §11)
select is(public.app_today(), (now() at time zone 'America/Sao_Paulo')::date, '§2 app_today = dia civil de America/Sao_Paulo');
select results_eq($$select start_day, end_day from public.app_period_bounds('week')$$,
  $$select public.app_today() - (extract(isodow from public.app_today())::integer - 1),
           public.app_today() - (extract(isodow from public.app_today())::integer - 1) + 6$$,
  '§2 semana = segunda..domingo da semana corrente (Brasília)');
select is((select extract(isodow from start_day)::integer from public.app_period_bounds('week')), 1, '§2 semana começa numa segunda-feira');
select results_eq($$select start_day, end_day from public.app_period_bounds('month')$$,
  $$select make_date(extract(year from public.app_today())::int, extract(month from public.app_today())::int, 1),
           (make_date(extract(year from public.app_today())::int, extract(month from public.app_today())::int, 1) + interval '1 month')::date - 1$$,
  '§11 mês = 1º..último dia do mês corrente');
select results_eq($$select start_day, end_day from public.app_period_bounds('season')$$,
  $$select season_start, season_end from public.settings where id = 1$$, '§11 temporada = settings.season_start..season_end');
select is_empty($$select * from public.app_period_bounds('year')$$, '§11 período inválido → 0 linhas');

-- ---------------------------------------------------------------- Limpeza de texto (SR-DA-30)
select is(public.clean_user_text('ab' || chr(8238) || 'c' || chr(8203) || 'd' || chr(7) || 'e', true), 'abcde',
          'SR-DA-30 remove U+202E (bidi), U+200B (zero-width) e U+0007 (controle)');
select is(public.clean_user_text(E'linha1\nlinha2', true), E'linha1\nlinha2', 'SR-DA-30 mantém \n quando permitido');
select is(public.clean_user_text(E'linha1\nlinha2', false), 'linha1linha2', 'SR-DA-30 remove \n em nomes');
select is(public.clean_user_text('ｆｕｃｋ', false), 'fuck', 'SR-DA-30 NFKC: fullwidth vira ASCII');
select is(public.normalize_chat_text('F@ÇÃO  1337!!!'), 'facao ieet', 'SR-DA-31 normalização: unaccent, lower, leet, pontuação');

-- ---------------------------------------------------------------- Palavrões (SR-DA-31)
select ok(public.contains_profanity('p0rr4'),    'SR-DA-31 p0rr4 bloqueado (leet)');
select ok(public.contains_profanity('f.u.c.k'),  'SR-DA-31 f.u.c.k bloqueado (letras separadas)');
select ok(public.contains_profanity('fuuuuck'),  'SR-DA-31 fuuuuck bloqueado (repetição)');
select ok(public.contains_profanity('FÚCK'),     'SR-DA-31 FÚCK bloqueado (acento/maiúscula)');
select ok(public.contains_profanity('ｆｕｃｋ'), 'SR-DA-30 fullwidth bloqueado');
select ok(public.contains_profanity('seu f d p'), 'SR-DA-31 "f d p" bloqueado');
select ok(public.contains_profanity('que merda'), 'SR-DA-31 termo PT bloqueado');
select ok(not public.contains_profanity('I like grapes'), 'SR-DA-31 frase limpa passa');
select ok(not public.contains_profanity('my class has glass'), 'SR-DA-31 sem falso positivo em class/glass');
select ok(not public.contains_profanity('the assistant is here'), 'SR-DA-31 sem falso positivo em assistant');
select ok(not public.contains_profanity(''), 'SR-DA-31 texto vazio passa');

-- ---------------------------------------------------------------- Contato (SR-DA-32, O0-DA-01.1b item G)
select ok(public.contains_contact_info('meu zap 11 91234-5678'), 'G(1.1b) bloqueia "meu zap 11 91234-5678"');
select ok(public.contains_contact_info('acesse bit.ly/x'),       'G(1.1b) bloqueia "acesse bit.ly/x"');
select ok(public.contains_contact_info('me chama em a@b.com'),   'G(1.1b) bloqueia "me chama em a@b.com"');
select ok(public.contains_contact_info('pix 123e4567-e89b-42d3-a456-426614174000'), 'G(1.1b) bloqueia UUID (chave PIX)');
select ok(public.contains_contact_info('www.site.com'),          'G(1.1b) bloqueia "www.site.com"');
select ok(public.contains_contact_info('https://example.org/x'), 'G(1.1b) bloqueia URL https://');
select ok(public.contains_contact_info('cpf 123.456.789-09'),    'G(1.1b) bloqueia CPF com máscara');
select ok(public.contains_contact_info('+55 (11) 91234-5678'),   'G(1.1b) bloqueia telefone com +55 e parênteses');
select ok(public.contains_contact_info('site.com.br'),           'G(1.1b) bloqueia domínio .com.br');
select ok(not public.contains_contact_info('I am 25 years old'),    'G(1.1b) passa "I am 25 years old"');
select ok(not public.contains_contact_info('Level 2 has 10 words'), 'G(1.1b) passa "Level 2 has 10 words"');
select ok(not public.contains_contact_info('See you at 7.30'),      'G(1.1b) passa "See you at 7.30"');
select ok(not public.contains_contact_info('e.g. apple'),           'G(1.1b) passa "e.g. apple"');
select ok(not public.contains_contact_info('I was born in 1990'),   'G(1.1b) passa "I was born in 1990"');

-- ---------------------------------------------------------------- Nome de exibição (SR-DA-33, item F)
select is(public.display_name_error('João'),     null::text, 'SR-DA-33 "João" válido');
select is(public.display_name_error('Ana_B'),    null::text, 'SR-DA-33 "Ana_B" válido');
select is(public.display_name_error('Zé-Maria'), null::text, 'SR-DA-33 "Zé-Maria" válido');
select is(public.display_name_error('Modesto'),  null::text, 'SR-DA-33 "Modesto" válido (mod só por igualdade)');
select is(public.display_name_error('A'), 'DISPLAY_NAME_INVALID', 'SR-DA-33 1 caractere → INVALID');
select is(public.display_name_error(repeat('a', 21)), 'DISPLAY_NAME_INVALID', 'SR-DA-33 21 caracteres → INVALID');
select is(public.display_name_error('Ana ' || chr(128512)), 'DISPLAY_NAME_INVALID', 'SR-DA-33 emoji → INVALID');
select is(public.display_name_error('Ana#1'), 'DISPLAY_NAME_INVALID', 'SR-DA-33 símbolo → INVALID');
select is(public.display_name_error(chr(1072) || 'dmin'), 'DISPLAY_NAME_INVALID', 'SR-DA-33 homóglifo cirílico → INVALID');
select is(public.display_name_error('Admin'), 'DISPLAY_NAME_RESERVED', 'SR-DA-33 "Admin" → RESERVED');
select is(public.display_name_error('ADM1N'), 'DISPLAY_NAME_RESERVED', 'SR-DA-33 "ADM1N" → RESERVED');
select is(public.display_name_error('Suporte BitEnglish'), 'DISPLAY_NAME_RESERVED', 'SR-DA-33 "Suporte BitEnglish" → RESERVED');
select is(public.display_name_error('mod'), 'DISPLAY_NAME_RESERVED', 'SR-DA-33 "mod" → RESERVED (igualdade)');
select is(public.display_name_error('a.d.m'), 'DISPLAY_NAME_RESERVED', 'SR-DA-33 "a.d.m" → RESERVED (dobra sem pontuação)');
select is(public.display_name_error('Staff Ana'), 'DISPLAY_NAME_RESERVED', 'SR-DA-33 "Staff Ana" → RESERVED (contenção)');
select is(public.display_name_error('Puta Velha'), 'DISPLAY_NAME_PROFANITY', 'SR-DA-33 palavrão → PROFANITY');

select * from finish();
rollback;
