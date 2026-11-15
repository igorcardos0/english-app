-- 00 · Esquema e privilégios (modelo.md §6–§9, §11; SR-DA-01..08, 13, 15, 41, 51, 53)
begin;
\ir _helpers/helpers.psql
select * from no_plan();

-- ---------------------------------------------------------------- Inventário
select is((select count(*) from pg_tables where schemaname = 'public'), 34::bigint, 'modelo §changelog: 34 tabelas em public');
select is((select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace
            and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')), 83::bigint,
          'modelo §8: 83 funções em public');

-- ---------------------------------------------------------------- SR-DA-01 RLS em 100 %
select is_empty($$select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
                   where n.nspname = 'public' and c.relkind in ('r','p') and not c.relrowsecurity$$,
                'SR-DA-01 toda tabela de public tem RLS ligada');
select ok((select relrowsecurity from pg_class where oid = 'private.deleted_accounts'::regclass), 'SR-DA-01 private.deleted_accounts com RLS');

-- ---------------------------------------------------------------- SR-DA-02 anon sem nada em public
select is_empty($$select c.relname from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p','v','m','f')
                   and (has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
                        or has_any_column_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,REFERENCES'))$$,
                'SR-DA-02 anon sem privilégio em tabela/coluna de public');
select is_empty($$select c.relname from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'S'
                   and case when c.relkind = 'S' then has_sequence_privilege('anon', c.oid, 'USAGE,SELECT,UPDATE') else false end$$,
                'SR-DA-02 anon sem privilégio em sequência de public');
select is_empty($$select p.oid::regprocedure::text from pg_proc p where p.pronamespace = 'public'::regnamespace
                   and has_function_privilege('anon', p.oid, 'EXECUTE')$$,
                'SR-DA-02 anon sem EXECUTE em função de public');
select is_empty($$select routine_name from information_schema.role_routine_grants
                   where grantee in ('anon', 'PUBLIC') and routine_schema = 'public'$$,
                'SR-DA-02 information_schema: nenhuma função de public concedida a anon/PUBLIC');
select is_empty($$select table_name from information_schema.role_table_grants where grantee = 'anon' and table_schema = 'public'$$,
                'SR-DA-02 information_schema: nenhuma tabela de public concedida a anon');

-- ---------------------------------------------------------------- SR-DA-03 opt-in
select is_empty($$select a::text from pg_default_acl d, unnest(d.defaclacl) a
                   where d.defaclrole = 'postgres'::regrole and d.defaclnamespace = 'public'::regnamespace
                     and (a::text like 'anon=%' or a::text like '=X/%' or a::text like 'authenticated=%')$$,
                'SR-DA-03 default ACL de postgres em public não concede nada a PUBLIC/anon/authenticated');

-- ---------------------------------------------------------------- SR-DA-04/06 matriz de EXECUTE (§8)
select set_eq($$select p.proname::text from pg_proc p where p.pronamespace = 'public'::regnamespace
                 and has_function_privilege('authenticated', p.oid, 'EXECUTE')$$,
  array['can_access_room','complete_game_session','consume_ai_quota','delete_my_account','due_reviews','get_home_summary',
        'get_my_chat_rooms','get_or_create_direct_room','get_public_profile','get_public_profiles','get_ranking','get_stage_content',
        'get_study_path','is_admin','join_class_by_code','leave_class','mark_room_read','my_class_id','report_content','report_message',
        'report_user','save_push_subscription','search_public_profiles','start_game_session',
        'admin_ban_user','admin_create_class','admin_delete_message','admin_delete_user','admin_lift_suspension','admin_list_classes',
        'admin_list_users','admin_list_xp_anomalies','admin_move_users','admin_regenerate_invite_code','admin_resolve_content_report',
        'admin_resolve_report','admin_restore_message','admin_set_published','admin_set_role','admin_suspend_user','admin_unban_user',
        'admin_update_class','admin_update_settings'],
  'SR-DA-04 authenticated executa exatamente as 43 funções "authenticated" do §8');
select set_eq($$select p.proname::text from pg_proc p where p.pronamespace = 'public'::regnamespace
                 and has_function_privilege('service_role', p.oid, 'EXECUTE')$$,
  array['award_weekly_class_champions','claim_streak_reminder_targets','purge_expired_data','record_push_results'],
  'SR-DA-04 service_role executa exatamente as 4 funções de serviço');
select is_empty($$select p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace
                   and has_function_privilege('authenticated', p.oid, 'EXECUTE')
                   and p.proname in ('write_audit','award_achievement','calc_game_xp','generate_invite_code','delete_user_cascade',
                     'normalize_chat_text','contains_profanity','contains_contact_info','is_banned','assert_admin','study_path_rows',
                     'display_name_error','report_rate_limited','class_to_jsonb','purge_expired_data','award_weekly_class_champions',
                     'assert_active_user',
                     'claim_streak_reminder_targets','handle_new_user','messages_before_insert','profiles_before_write','app_today',
                     'stage_crossword_layout','stage_game_compat','normalize_audit_reason','record_push_results')$$,
                'SR-DA-06 helpers internos e funções de serviço sem EXECUTE para authenticated');
select function_privs_are('public', 'delete_my_account', array[]::text[], 'authenticated', array['EXECUTE'], 'SR-DA-50(b) delete_my_account executável por authenticated');
select function_privs_are('public', 'delete_my_account', array[]::text[], 'anon', array[]::text[], 'SR-DA-04 delete_my_account sem EXECUTE para anon');
select function_privs_are('public', 'purge_expired_data', array[]::text[], 'authenticated', array[]::text[], 'SR-DA-04 purge_expired_data negado a authenticated');
select function_privs_are('public', 'purge_expired_data', array[]::text[], 'service_role', array['EXECUTE'], 'SR-DA-04 purge_expired_data para service_role');
select function_privs_are('public', 'claim_streak_reminder_targets', array[]::text[], 'authenticated', array[]::text[], 'SR-DA-44 claim_streak_reminder_targets negado a authenticated');
select function_privs_are('public', 'award_weekly_class_champions', array[]::text[], 'authenticated', array[]::text[], 'SR-DA-04 award_weekly_class_champions negado a authenticated');
select function_privs_are('public', 'admin_ban_user', array['uuid','text'], 'service_role', array[]::text[], 'SR-DA-04 RPC admin sem EXECUTE para service_role');
select function_privs_are('public', 'write_audit', array['text','text','text','jsonb'], 'authenticated', array[]::text[], 'SR-DA-06 write_audit interna');
select function_privs_are('public', 'calc_game_xp', array['integer','integer','integer','integer','integer','integer','integer'], 'authenticated', array[]::text[], 'SR-DA-06 calc_game_xp interna');

-- ---------------------------------------------------------------- SR-DA-05 SECURITY DEFINER com search_path
select is_empty($$select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                   where p.prosecdef and n.nspname in ('public','private')
                     and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')$$,
                'SR-DA-05 toda função SECURITY DEFINER tem search_path fixo');
select is_empty($$select p.oid::regprocedure::text from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosecdef
                   and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c = 'search_path=""')$$,
                'SR-DA-05 search_path das SECURITY DEFINER é vazio');
select is_empty($$select p.oid::regprocedure::text from pg_proc p where p.pronamespace = 'public'::regnamespace
                   and pg_get_userbyid(p.proowner) <> 'postgres'$$, 'modelo §8 todas as funções têm dono postgres');

-- ---------------------------------------------------------------- SR-DA-10/20 (revisão automatizada no catálogo)
select set_eq($$select p.proname::text from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosrc ~* 'user_meta_?data'$$,
              array['handle_new_user'], 'SR-DA-10 só handle_new_user lê raw_user_meta_data (nenhuma autorização por metadata)');
select is_empty($$select polname from pg_policy where pg_get_expr(polqual, polrelid) ~* 'meta_?data' or pg_get_expr(polwithcheck, polrelid) ~* 'meta_?data'$$,
                'SR-DA-10 nenhuma policy usa metadata do usuário');
select is_empty($$select p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosrc ~* 'bitenglish\.test'$$,
                'SR-DA-20 nenhuma função contém usuário de teste @bitenglish.test');

-- ---------------------------------------------------------------- SR-DA-07/08/53
select is_empty($$select relname from pg_class where relnamespace = 'public'::regnamespace
                   and ((relkind = 'v' and not coalesce(reloptions @> array['security_invoker=true'], false)) or relkind in ('m','f'))$$,
                'SR-DA-07 sem view definer, materialized view ou foreign table em public');
select is_empty($$select table_name, column_name from information_schema.columns where table_schema = 'public'
                   and (column_name ilike '%email%' or column_name ilike '%phone%')$$, 'SR-DA-08 nenhuma coluna de e-mail/telefone em public');
select is_empty($$select 1 from pg_extension where extname = 'pg_graphql'$$, 'SR-DA-53 pg_graphql não habilitado');

-- ---------------------------------------------------------------- Privilégios de tabela por papel (§6/§7; SR-DA-13)
select table_privs_are('public', 'profiles',            'authenticated', array['SELECT'], '§7 profiles: SELECT (UPDATE só por coluna)');
select table_privs_are('public', 'classes',             'authenticated', array[]::text[], '§7 classes: só SELECT por coluna');
select table_privs_are('public', 'class_members',       'authenticated', array['SELECT'], '§7 class_members: SELECT');
select table_privs_are('public', 'class_join_attempts', 'authenticated', array[]::text[], '§7 class_join_attempts: nada');
select table_privs_are('public', 'levels',              'authenticated', array['SELECT','INSERT','UPDATE','DELETE'], '§7 levels: S/I/U/D (RLS admin)');
select table_privs_are('public', 'stages',              'authenticated', array['SELECT','INSERT','UPDATE','DELETE'], '§7 stages: S/I/U/D (RLS admin)');
select table_privs_are('public', 'words',               'authenticated', array['SELECT','INSERT','UPDATE','DELETE'], '§7 words: S/I/U/D (RLS admin)');
select table_privs_are('public', 'stage_words',         'authenticated', array['SELECT','INSERT','UPDATE','DELETE'], '§7 stage_words: S/I/U/D (RLS admin)');
select table_privs_are('public', 'stage_crossword_entries', 'authenticated', array['SELECT','INSERT','UPDATE','DELETE'], '§7 stage_crossword_entries: S/I/U/D (RLS admin)');
select table_privs_are('public', 'sentences',           'authenticated', array['SELECT','INSERT','UPDATE','DELETE'], '§7 sentences: S/I/U/D (RLS admin)');
select table_privs_are('public', 'game_types',          'authenticated', array['SELECT','INSERT','UPDATE','DELETE'], '§7 game_types: S/I/U/D (RLS admin)');
select table_privs_are('public', 'achievements',        'authenticated', array['SELECT','INSERT','UPDATE','DELETE'], '§7 achievements: S/I/U/D (RLS admin)');
select table_privs_are('public', 'game_sessions',       'authenticated', array['SELECT'], 'SR-DA-13 game_sessions: só SELECT');
select table_privs_are('public', 'daily_stats',         'authenticated', array['SELECT'], 'SR-DA-13 daily_stats: só SELECT');
select table_privs_are('public', 'word_progress',       'authenticated', array['SELECT'], 'SR-DA-13 word_progress: só SELECT');
select table_privs_are('public', 'streaks',             'authenticated', array['SELECT'], 'SR-DA-13 streaks: só SELECT');
select table_privs_are('public', 'user_stats',          'authenticated', array['SELECT'], 'SR-DA-13 user_stats: só SELECT');
select table_privs_are('public', 'stage_progress',      'authenticated', array['SELECT'], 'SR-DA-13 stage_progress: só SELECT');
select table_privs_are('public', 'user_achievements',   'authenticated', array['SELECT'], 'SR-DA-13 user_achievements: só SELECT');
select table_privs_are('public', 'chat_rooms',          'authenticated', array['SELECT'], 'SR-DA-34 chat_rooms: só SELECT (DM só por RPC)');
select table_privs_are('public', 'chat_members',        'authenticated', array['SELECT'], 'SR-DA-34 chat_members: só SELECT');
select table_privs_are('public', 'messages',            'authenticated', array['SELECT'], '§7 messages: SELECT (INSERT só por coluna)');
select table_privs_are('public', 'moderated_messages',  'authenticated', array['SELECT'], '§7 moderated_messages: SELECT (RLS admin)');
select table_privs_are('public', 'blocks',              'authenticated', array['SELECT','DELETE'], '§7 blocks: SELECT/DELETE (INSERT por coluna)');
select table_privs_are('public', 'profanity_terms',     'authenticated', array['SELECT','INSERT','DELETE'], '§7 profanity_terms: S/I/D (RLS admin)');
select table_privs_are('public', 'reports',             'authenticated', array['SELECT'], 'SR-DA-13 reports: só SELECT');
select table_privs_are('public', 'bans',                'authenticated', array['SELECT'], 'SR-DA-13 bans: só SELECT');
select table_privs_are('public', 'content_reports',     'authenticated', array['SELECT'], 'SR-DA-13 content_reports: só SELECT');
select table_privs_are('public', 'settings',            'authenticated', array['SELECT'], 'SR-DA-47 settings: só SELECT');
select table_privs_are('public', 'audit_log',           'authenticated', array['SELECT'], 'SR-DA-15 audit_log: só SELECT');
select table_privs_are('public', 'push_subscriptions',  'authenticated', array['SELECT','DELETE'], 'SR-DA-43 push_subscriptions: SELECT/DELETE');
select table_privs_are('public', 'streak_reminders',    'authenticated', array[]::text[], '§7 streak_reminders: nada');
select table_privs_are('public', 'ai_usage',            'authenticated', array['SELECT'], 'SR-DA-48 ai_usage: só SELECT');
select table_privs_are('public', 'chat_reads',          'authenticated', array[]::text[], '§7 chat_reads: nada (só mark_room_read/get_my_chat_rooms)');

-- privilégios por coluna
select set_eq($$select a.attname::text from pg_attribute a where a.attrelid = 'public.profiles'::regclass and a.attnum > 0 and not a.attisdropped
                 and has_column_privilege('authenticated', 'public.profiles', a.attname, 'UPDATE')$$,
              array['display_name','avatar_key','daily_goal_minutes','onboarded_at'],
              'SR-DA-11 UPDATE em profiles só em display_name, avatar_key, daily_goal_minutes, onboarded_at');
select ok(not has_column_privilege('authenticated', 'public.profiles', 'role', 'UPDATE'), 'SR-DA-20 authenticated sem UPDATE em profiles.role');
select ok(not has_column_privilege('authenticated', 'public.classes', 'invite_code', 'SELECT'), 'SR-DA-41 invite_code ilegível por authenticated');
select set_eq($$select a.attname::text from pg_attribute a where a.attrelid = 'public.classes'::regclass and a.attnum > 0 and not a.attisdropped
                 and has_column_privilege('authenticated', 'public.classes', a.attname, 'SELECT')$$,
              array['id','name','emblem_symbol','emblem_color','created_by','created_at','updated_at'],
              'SR-DA-41 SELECT em classes só nas colunas sem invite_code');
select set_eq($$select a.attname::text from pg_attribute a where a.attrelid = 'public.messages'::regclass and a.attnum > 0 and not a.attisdropped
                 and has_column_privilege('authenticated', 'public.messages', a.attname, 'INSERT')$$,
              array['room_id','body','client_id'], 'SR-DA-29 INSERT em messages só em room_id, body, client_id (sender_id é forçado)');
select set_eq($$select a.attname::text from pg_attribute a where a.attrelid = 'public.blocks'::regclass and a.attnum > 0 and not a.attisdropped
                 and has_column_privilege('authenticated', 'public.blocks', a.attname, 'INSERT')$$,
              array['blocker_id','blocked_id'], '§7 INSERT em blocks só em blocker_id, blocked_id');

-- service_role: nenhum privilégio de tabela/sequência em public (O3-DA-03.1 item A; a secret key só usa RPCs)
select is_empty($$select c.relname from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p','v','m','f')
                   and (has_table_privilege('service_role', c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN')
                        or has_any_column_privilege('service_role', c.oid, 'SELECT,INSERT,UPDATE,REFERENCES'))$$,
                '§7.4 service_role sem privilégio em tabela/coluna de public');
select is_empty($$select c.relname from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'S'
                   and case when c.relkind = 'S' then has_sequence_privilege('service_role', c.oid, 'USAGE,SELECT,UPDATE') else false end$$,
                '§7.4 service_role sem privilégio em sequência de public');
select is_empty($$select table_name from information_schema.role_table_grants where grantee = 'service_role' and table_schema = 'public'$$,
                '§7.4 information_schema: nenhuma tabela de public concedida a service_role');
select is_empty($$select a::text from pg_default_acl d, unnest(d.defaclacl) a
                   where d.defaclrole = 'postgres'::regrole and d.defaclnamespace = 'public'::regnamespace and a::text like 'service_role=%'$$,
                '§7.4 default ACL de postgres em public sem service_role');

-- service_role: audit_log append-only
select ok(not has_table_privilege('service_role', 'public.audit_log', 'INSERT'),   'SR-DA-15 service_role sem INSERT em audit_log');
select ok(not has_table_privilege('service_role', 'public.audit_log', 'UPDATE'),   'SR-DA-15 service_role sem UPDATE em audit_log');
select ok(not has_table_privilege('service_role', 'public.audit_log', 'DELETE'),   'SR-DA-15 service_role sem DELETE em audit_log');
select ok(not has_table_privilege('service_role', 'public.audit_log', 'TRUNCATE'), 'SR-DA-15 service_role sem TRUNCATE em audit_log');

-- schema private fechado
select ok(not has_schema_privilege('anon', 'private', 'USAGE'),          '§5.22 anon sem USAGE em private');
select ok(not has_schema_privilege('authenticated', 'private', 'USAGE'), '§5.22 authenticated sem USAGE em private');
select ok(not has_schema_privilege('service_role', 'private', 'USAGE'),  '§5.22 service_role sem USAGE em private');

-- ---------------------------------------------------------------- Realtime (SR-DA-51)
select set_eq($$select schemaname || '.' || tablename from pg_publication_tables where pubname = 'supabase_realtime'$$,
              array['public.messages'], 'SR-DA-51 supabase_realtime contém só public.messages');
select is((select relreplident::text from pg_class where oid = 'public.messages'::regclass), 'd', 'SR-DA-51 messages com REPLICA IDENTITY DEFAULT');

-- ---------------------------------------------------------------- pg_cron (§11; SR-DA-49)
select results_eq($$select jobname::text, schedule::text, command::text from cron.job where jobname like 'bitenglish-%' order by jobname$$,
  $$values ('bitenglish-purge-expired-data'::text, '30 6 * * *'::text, 'select public.purge_expired_data();'::text),
           ('bitenglish-weekly-class-champions', '5 3 * * 1', 'select public.award_weekly_class_champions();')$$,
  '§11 jobs pg_cron com a agenda documentada');

-- ---------------------------------------------------------------- Triggers (§9)
select set_eq($$select c.relname || '.' || t.tgname from pg_trigger t join pg_class c on c.oid = t.tgrelid
                 where not t.tgisinternal and (c.relnamespace = 'public'::regnamespace or t.tgname = 'on_auth_user_created')$$,
  array['achievements.achievements_audit','achievements.achievements_set_updated_at','audit_log.audit_log_immutable_row',
        'audit_log.audit_log_immutable_truncate','classes.classes_after_insert','classes.classes_set_updated_at',
        'game_types.game_types_audit','game_types.game_types_set_updated_at','levels.levels_audit','levels.levels_set_updated_at',
        'messages.messages_after_insert','messages.messages_before_insert','profanity_terms.profanity_terms_audit',
        'profanity_terms.profanity_terms_normalize','profiles.profiles_before_write','sentences.sentences_audit',
        'sentences.sentences_set_updated_at','settings.settings_set_updated_at','stage_crossword_entries.stage_crossword_entries_audit',
        'stage_progress.stage_progress_set_updated_at',
        'stage_words.stage_words_audit','stages.stages_audit','stages.stages_set_updated_at','streaks.streaks_set_updated_at',
        'user_stats.user_stats_set_updated_at','users.on_auth_user_created','words.words_audit','words.words_set_updated_at'],
  '§9 triggers documentados (28)');

-- ---------------------------------------------------------------- Referência
select is((select count(*) from public.game_types), 12::bigint, '§5.6 12 game_types');
select set_eq($$select code from public.game_types where review_allowed$$, array['quick_quiz','match_pairs'], '§3.1 só quick_quiz e match_pairs aceitam revisão');
select is((select count(*) from public.achievements), 10::bigint, '§5.6 10 conquistas');
select ok((select count(*) from public.profanity_terms) >= 40, '§5.15 lista inicial de palavrões (≥ 40)');
select is((select count(*) from public.chat_rooms where kind = 'general'), 1::bigint, '§5.12 exatamente uma sala geral');
-- DEFAULT das colunas (catálogo), não a linha atual: o admin (inclusive o do E2E no banco local) pode ter mudado os valores.
select results_eq($$select (select pg_get_expr(d.adbin, d.adrelid)
                              from pg_attrdef d join pg_attribute a on a.attrelid = d.adrelid and a.attnum = d.adnum
                             where d.adrelid = 'public.settings'::regclass and a.attname = u.c)::int
                      from unnest(array['xp_game_base', 'xp_per_correct', 'xp_game_cap', 'xp_perfect_bonus', 'xp_daily_cap',
                                        'default_daily_goal_minutes', 'ai_daily_limit', 'chat_max_per_minute', 'chat_max_per_day',
                                        'chat_max_length']) with ordinality u(c, o)
                     order by u.o$$,
                  $$values (10), (1), (20), (5), (600), (10), (20), (20), (300), (500)$$, 'gamificacao §1 constantes padrão em settings (DEFAULT das colunas)');

select * from finish();
rollback;
