-- 21 · Trigger de moderação do chat (messages_before_insert / messages_after_insert): cada código na ordem
-- de erros.md §2.5, sender_id forçado, limpeza de texto, limites 20/min e 300/dia, contato, palavrões
-- (SR-DA-21, 29, 30, 31, 32, 35, 36; O0-DA-01.1b itens D e G)
begin;
\ir _helpers/helpers.psql
select * from no_plan();

do $$
declare k text;
begin
  perform tests.sys_exec('delete from public.classes');
  perform tests.sys_exec($q$delete from public.chat_rooms where kind = 'direct'$q$);
  perform tests.sys_exec($q$update public.settings set chat_max_per_minute = 20, chat_max_per_day = 300, chat_max_length = 500$q$);
  foreach k in array array['A','B','C','OK','OK2','BAN','SUS','MIN','DAY','PROF','CT'] loop
    perform tests.create_user(k);
  end loop;
  perform tests.create_class('Turma X', 'XRAY-2B3');
  perform tests.create_class('Turma Y', 'YANK-4C5');
  perform tests.add_member('A', 'Turma X');
  perform tests.add_member('C', 'Turma X');
  perform tests.add_member('B', 'Turma Y');
  perform tests.ban('BAN');
  perform tests.suspend('SUS', now() + interval '1 day');
  perform tests.set('dm_ab', tests.dm_room('A', 'B')::text);
  perform tests.set('dm_ac', tests.dm_room('A', 'C')::text);
end $$;

-- ================================================================ AUTH_REQUIRED (1º da ordem)
select set_config('request.jwt.claims', '{"role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$insert into public.messages (room_id, body) values (tests.general_room(), '')$$, 'P0001', 'AUTH_REQUIRED',
                 'erros §2.5 sem usuário → AUTH_REQUIRED (antes de qualquer outra regra)');
select tests.clear_auth();

-- ================================================================ ACCOUNT_BANNED (D-A5) antes de suspensão/sala/vazio
select tests.suspend('BAN', now() + interval '1 day');
select tests.authenticate_as('BAN');
select throws_ok($$insert into public.messages (room_id, body) values (tests.class_room('Turma Y'), '')$$, 'P0001', 'ACCOUNT_BANNED',
                 'erros §2.5 banido + suspenso + sala proibida + vazio → ACCOUNT_BANNED');
select throws_ok($$insert into public.messages (room_id, body) values (tests.general_room(), 'oi')$$, 'P0001', 'ACCOUNT_BANNED', 'SR-DA-21 / D-A5 banido na sala geral → ACCOUNT_BANNED');
select tests.clear_auth();

-- ================================================================ CHAT_SUSPENDED antes de sala/vazio; suspenso continua lendo
select tests.authenticate_as('SUS');
select throws_ok($$insert into public.messages (room_id, body) values (tests.class_room('Turma Y'), '')$$, 'P0001', 'CHAT_SUSPENDED',
                 'erros §2.5 suspenso + sala proibida + vazio → CHAT_SUSPENDED');
select throws_ok($$insert into public.messages (room_id, body) values (tests.general_room(), 'oi')$$, 'P0001', 'CHAT_SUSPENDED', '§5.17 suspenso não escreve');
select ok(public.can_access_room(tests.general_room()), '§5.17 suspenso continua com acesso de leitura à sala geral');
select tests.clear_auth();
select tests.sys_exec(format($$update public.profiles set suspended_until = now() - interval '1 second' where id = %L$$, tests.uid('SUS')));
select tests.authenticate_as('SUS');
select lives_ok($$insert into public.messages (room_id, body) values (tests.general_room(), 'voltei')$$, 'SR-DA-21 suspensão vencida → volta a escrever');
select tests.clear_auth();

-- ================================================================ CHAT_ROOM_FORBIDDEN antes de DM/vazio
select tests.authenticate_as('A');
select throws_ok($$insert into public.messages (room_id, body) values (tests.class_room('Turma Y'), '')$$, 'P0001', 'CHAT_ROOM_FORBIDDEN',
                 'erros §2.5 sala de turma alheia + vazio → CHAT_ROOM_FORBIDDEN');
select throws_ok($$insert into public.messages (room_id, body) values (gen_random_uuid(), 'oi')$$, 'P0001', 'CHAT_ROOM_FORBIDDEN', '§2.5 sala inexistente → CHAT_ROOM_FORBIDDEN');
select tests.clear_auth();
select tests.authenticate_as('B');
select throws_ok($$insert into public.messages (room_id, body) values (tests.get('dm_ac')::uuid, 'oi')$$, 'P0001', 'CHAT_ROOM_FORBIDDEN', 'SR-DA-29 DM alheia → CHAT_ROOM_FORBIDDEN');
select tests.clear_auth();

-- ================================================================ DM com bloqueio → DM_UNAVAILABLE (SR-DA-35), antes de vazio
select tests.sys_exec(format('insert into public.blocks (blocker_id, blocked_id) values (%L, %L)', tests.uid('A'), tests.uid('B')));
select tests.authenticate_as('B');
select throws_ok($$insert into public.messages (room_id, body) values (tests.get('dm_ab')::uuid, '')$$, 'P0001', 'DM_UNAVAILABLE',
                 'SR-DA-35 bloqueado escreve na DM (mesmo vazia) → DM_UNAVAILABLE');
select tests.clear_auth();
select tests.authenticate_as('A');
select throws_ok($$insert into public.messages (room_id, body) values (tests.get('dm_ab')::uuid, 'oi')$$, 'P0001', 'DM_UNAVAILABLE',
                 'SR-DA-35 quem bloqueou também não escreve na DM → DM_UNAVAILABLE');
select lives_ok($$insert into public.messages (room_id, body) values (tests.get('dm_ac')::uuid, 'oi C')$$, 'SR-DA-35 bloqueio vale só para a DM com B');
select is(tests.rowcount($$delete from public.blocks where blocked_id = tests.uid('B')$$), 1, 'SR-DA-35 A desbloqueia B');
select lives_ok($$insert into public.messages (room_id, body) values (tests.get('dm_ab')::uuid, 'oi de novo')$$, 'SR-DA-35 após desbloquear, A volta a enviar');
select tests.clear_auth();
select tests.authenticate_as('B');
select lives_ok($$insert into public.messages (room_id, body) values (tests.get('dm_ab')::uuid, 'oi A')$$, 'SR-DA-35 após desbloquear, B volta a enviar');
select tests.clear_auth();

-- ================================================================ vazio, longo, limpeza, sender forçado
select tests.authenticate_as('OK');
select throws_ok($$insert into public.messages (room_id, body) values (tests.general_room(), E'  \n ' || chr(8203) || chr(65279))$$, 'P0001', 'CHAT_EMPTY',
                 'erros §2.5 só espaços/quebras/invisíveis → CHAT_EMPTY');
select throws_ok($$insert into public.messages (room_id, body) values (tests.general_room(), repeat('a', 501) || ' merda')$$, 'P0001', 'CHAT_TOO_LONG',
                 'erros §2.5 501 caracteres (+ palavrão) → CHAT_TOO_LONG antes de CHAT_PROFANITY');
select lives_ok($$insert into public.messages (room_id, body) values (tests.general_room(), repeat('b', 500))$$, 'SR-DA-29 exatamente 500 caracteres → aceito');
select lives_ok($$insert into public.messages (room_id, body) values (tests.general_room(), 'ola' || chr(8238) || ' mun' || chr(8203) || 'do' || chr(7))$$,
                'SR-DA-30 mensagem com U+202E, U+200B e U+0007 é aceita');
select tests.clear_auth();
select is(tests.sys_value(format($$select body from public.messages where sender_id = %L and body like 'ola%%'$$, tests.uid('OK'))), 'ola mundo',
          'SR-DA-30 gravada sem bidi, zero-width e controle');
select tests.authenticate_as('OK');
select lives_ok($$insert into public.messages (room_id, body) values (tests.general_room(), 'hello world')$$, 'SR-DA-29 mensagem normal aceita');
select tests.clear_auth();
select results_eq(format($$select sender_id, created_at = now(), deleted_at is null from public.messages where body = 'hello world'$$),
                  format($$select %L::uuid, true, true$$, tests.uid('OK')), 'SR-DA-29 sender_id = auth.uid() e created_at = now() forçados');
select is(tests.sys_count(format('select messages_sent from public.user_stats where user_id = %L', tests.uid('OK'))), 3::bigint,
          '§5.13 messages_after_insert: messages_sent conta as 3 mensagens aceitas');

-- ================================================================ 20 por minuto (antes de contato)
select tests.authenticate_as('MIN');
select is((select count(*) from generate_series(1, 20) n where tests.rowcount(format($q$insert into public.messages (room_id, body) values (%L, %L)$q$,
                                                                     tests.general_room(), 'msg ' || n)) = 1), 20::bigint, 'SR-DA-29 20 mensagens no minuto → aceitas');
select throws_ok($$insert into public.messages (room_id, body) values (tests.general_room(), 'me liga 11 91234-5678')$$, 'P0001', 'CHAT_RATE_MINUTE',
                 'SR-DA-29 21ª no minuto (com contato) → CHAT_RATE_MINUTE antes de CHAT_CONTACT_BLOCKED');
select throws_ok($$insert into public.messages (room_id, body) values (tests.general_room(), repeat('z', 600))$$, 'P0001', 'CHAT_TOO_LONG',
                 'erros §2.5 CHAT_TOO_LONG vem antes de CHAT_RATE_MINUTE');
select tests.clear_auth();

-- ================================================================ 300 por dia (dia de Brasília)
alter table public.messages disable trigger messages_before_insert;
insert into public.messages (room_id, sender_id, body, created_at)
select tests.general_room(), tests.uid('DAY'), 'antiga ' || n, public.app_today()::timestamp at time zone 'America/Sao_Paulo'
  from generate_series(1, 300) n;
alter table public.messages enable trigger messages_before_insert;
-- se o teste rodar no 1º minuto do dia de Brasília as 300 linhas também estão na janela de 60 s
select tests.set('day_expected', case when now() - interval '60 seconds' >= (public.app_today()::timestamp at time zone 'America/Sao_Paulo')
                                      then 'CHAT_RATE_DAY' else 'CHAT_RATE_MINUTE' end);
select tests.authenticate_as('DAY');
select throws_ok($$insert into public.messages (room_id, body) values (tests.general_room(), 'acesse bit.ly/x')$$, 'P0001', tests.get('day_expected'),
                 'SR-DA-29 301ª no dia (com contato) → CHAT_RATE_DAY antes de CHAT_CONTACT_BLOCKED');
select tests.clear_auth();
update public.messages set created_at = (public.app_today()::timestamp at time zone 'America/Sao_Paulo') - interval '61 seconds' where sender_id = tests.uid('DAY');
select tests.authenticate_as('DAY');
select lives_ok($$insert into public.messages (room_id, body) values (tests.general_room(), 'novo dia')$$, '§2 mensagens de ontem (Brasília) não contam no limite diário');
select tests.clear_auth();

-- ================================================================ contato (SR-DA-32, item G) antes de palavrão
select tests.authenticate_as('CT');
select throws_ok($$insert into public.messages (room_id, body) values (tests.general_room(), 'merda, me chama em a@b.com')$$, 'P0001', 'CHAT_CONTACT_BLOCKED',
                 'erros §2.5 contato + palavrão → CHAT_CONTACT_BLOCKED antes de CHAT_PROFANITY');
select throws_ok($$insert into public.messages (room_id, body) values (tests.general_room(), 'meu zap 11 91234-5678')$$, 'P0001', 'CHAT_CONTACT_BLOCKED', 'G(1.1b) "meu zap 11 91234-5678" bloqueado');
select throws_ok($$insert into public.messages (room_id, body) values (tests.general_room(), 'acesse bit.ly/x')$$, 'P0001', 'CHAT_CONTACT_BLOCKED', 'G(1.1b) "acesse bit.ly/x" bloqueado');
select throws_ok($$insert into public.messages (room_id, body) values (tests.general_room(), 'me chama em a@b.com')$$, 'P0001', 'CHAT_CONTACT_BLOCKED', 'G(1.1b) "me chama em a@b.com" bloqueado');
select throws_ok($$insert into public.messages (room_id, body) values (tests.general_room(), 'pix 123e4567-e89b-42d3-a456-426614174000')$$, 'P0001', 'CHAT_CONTACT_BLOCKED', 'G(1.1b) UUID bloqueado');
select throws_ok($$insert into public.messages (room_id, body) values (tests.general_room(), 'www.site.com')$$, 'P0001', 'CHAT_CONTACT_BLOCKED', 'G(1.1b) "www.site.com" bloqueado');
select lives_ok($$insert into public.messages (room_id, body) values (tests.general_room(), 'I am 25 years old')$$, 'G(1.1b) "I am 25 years old" passa');
select lives_ok($$insert into public.messages (room_id, body) values (tests.general_room(), 'Level 2 has 10 words')$$, 'G(1.1b) "Level 2 has 10 words" passa');
select lives_ok($$insert into public.messages (room_id, body) values (tests.general_room(), 'See you at 7.30')$$, 'G(1.1b) "See you at 7.30" passa');
select lives_ok($$insert into public.messages (room_id, body) values (tests.general_room(), 'e.g. apple')$$, 'G(1.1b) "e.g. apple" passa');
select lives_ok($$insert into public.messages (room_id, body) values (tests.general_room(), 'I was born in 1990')$$, 'G(1.1b) "I was born in 1990" passa');
select tests.clear_auth();

-- ================================================================ palavrões (SR-DA-31), sem falso positivo
select tests.authenticate_as('PROF');
select throws_ok($$insert into public.messages (room_id, body) values (tests.general_room(), 'p0rr4')$$,    'P0001', 'CHAT_PROFANITY', 'SR-DA-31 "p0rr4" (leetspeak) → CHAT_PROFANITY');
select throws_ok($$insert into public.messages (room_id, body) values (tests.general_room(), 'f.u.c.k')$$,  'P0001', 'CHAT_PROFANITY', 'SR-DA-31 "f.u.c.k" (letras separadas) → CHAT_PROFANITY');
select throws_ok($$insert into public.messages (room_id, body) values (tests.general_room(), 'fuuuuck')$$,  'P0001', 'CHAT_PROFANITY', 'SR-DA-31 "fuuuuck" (repetição) → CHAT_PROFANITY');
select throws_ok($$insert into public.messages (room_id, body) values (tests.general_room(), 'FÚCK')$$,     'P0001', 'CHAT_PROFANITY', 'SR-DA-31 "FÚCK" (acento) → CHAT_PROFANITY');
select throws_ok($$insert into public.messages (room_id, body) values (tests.general_room(), 'ｆｕｃｋ')$$, 'P0001', 'CHAT_PROFANITY', 'SR-DA-30 "ｆｕｃｋ" (fullwidth) → CHAT_PROFANITY');
select throws_ok($$insert into public.messages (room_id, body) values (tests.general_room(), 'seu c a r a l h o')$$, 'P0001', 'CHAT_PROFANITY', 'SR-DA-31 PT com letras separadas → CHAT_PROFANITY');
select lives_ok($$insert into public.messages (room_id, body) values (tests.general_room(), 'my class has glass windows')$$, 'SR-DA-31 sem falso positivo em "class"/"glass"');
select lives_ok($$insert into public.messages (room_id, body) values (tests.general_room(), 'the assistant helped me')$$, 'SR-DA-31 sem falso positivo em "assistant"');
select lives_ok($$insert into public.messages (room_id, body) values (tests.general_room(), 'I like grapes')$$, 'SR-DA-31 frase limpa passa');
select tests.clear_auth();

-- ================================================================ comprimento configurável
select tests.sys_exec('update public.settings set chat_max_length = 50');
select tests.authenticate_as('OK2');
select throws_ok($$insert into public.messages (room_id, body) values (tests.general_room(), repeat('c', 51))$$, 'P0001', 'CHAT_TOO_LONG', 'erros §2.5 limite segue settings.chat_max_length');
select tests.clear_auth();

select * from finish();
rollback;
