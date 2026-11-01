-- =====================================================================================
-- BitEnglish · 20261029120900_retention_cron.sql
-- Retenção (LGPD + plano Free ~500 MB) e jobs agendados com pg_cron.
-- pg_cron está disponível em todos os planos do Supabase (inclusive Free), instalado no
-- schema pg_catalog; os jobs ficam em cron.job e rodam como o usuário que os agendou (postgres).
-- Horários em UTC (cron.timezone padrão = GMT).
--
-- Rollback: select cron.unschedule('bitenglish-purge-expired-data');
--           select cron.unschedule('bitenglish-weekly-class-champions');
--           drop function public.purge_expired_data(); (a extensão pode permanecer)
-- Fallback sem pg_cron: Vercel Cron chamando purge_expired_data() e
-- award_weekly_class_champions() via RPC com a service_role (ambas executáveis por service_role).
-- =====================================================================================

create extension if not exists pg_cron with schema pg_catalog;

grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;

-- -------------------------------------------------------------------------------------
-- purge_expired_data: apaga em lotes de 5.000 (máx. 40 lotes por tabela por execução —
-- o que sobrar sai na execução seguinte). Retorna as contagens.
-- -------------------------------------------------------------------------------------
create or replace function public.purge_expired_data()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  c_batch constant integer := 5000;
  c_max_batches constant integer := 40;
  v_n integer;
  v_sessions integer := 0;
  v_messages integer := 0;
  v_attempts integer := 0;
  v_reports integer := 0;
  v_content_reports integer := 0;
  v_audit integer := 0;
  v_push integer := 0;
  v_stale integer := 0;
  v_tombstones integer := 0;
  v_reminders integer := 0;
  v_ai integer := 0;
begin
  -- partidas abertas há mais de 1 dia nunca serão concluídas (complete exige ≤ 60 min)
  update public.game_sessions gs
     set status = 'expired', completed_at = now(), reject_reason = 'SESSION_EXPIRED'
   where gs.status = 'started' and gs.started_at < now() - interval '1 day';
  get diagnostics v_stale = row_count;

  for v_i in 1..c_max_batches loop
    delete from public.game_sessions gs
     where gs.id in (select g.id from public.game_sessions g
                      where g.started_at < now() - interval '90 days' limit c_batch);
    get diagnostics v_n = row_count;
    v_sessions := v_sessions + v_n;
    exit when v_n < c_batch;
  end loop;

  for v_i in 1..c_max_batches loop
    delete from public.messages m
     where m.id in (select x.id from public.messages x
                     where x.created_at < now() - interval '180 days' limit c_batch);
    get diagnostics v_n = row_count;
    v_messages := v_messages + v_n;
    exit when v_n < c_batch;
  end loop;

  for v_i in 1..c_max_batches loop
    delete from public.class_join_attempts a
     where a.id in (select x.id from public.class_join_attempts x
                     where x.attempted_at < now() - interval '7 days' limit c_batch);
    get diagnostics v_n = row_count;
    v_attempts := v_attempts + v_n;
    exit when v_n < c_batch;
  end loop;

  delete from public.reports r
   where r.status <> 'open' and r.resolved_at < now() - interval '365 days';
  get diagnostics v_reports = row_count;

  delete from public.content_reports r
   where r.status <> 'open' and r.resolved_at < now() - interval '365 days';
  get diagnostics v_content_reports = row_count;

  for v_i in 1..c_max_batches loop
    delete from public.audit_log a
     where a.id in (select x.id from public.audit_log x
                     where x.created_at < now() - interval '24 months' limit c_batch);
    get diagnostics v_n = row_count;
    v_audit := v_audit + v_n;
    exit when v_n < c_batch;
  end loop;

  delete from public.push_subscriptions ps where ps.failure_count >= 5;
  get diagnostics v_push = row_count;

  delete from private.deleted_accounts d where d.deleted_at < now() - interval '60 days';
  get diagnostics v_tombstones = row_count;

  delete from public.streak_reminders r where r.day < public.app_today() - 7;
  get diagnostics v_reminders = row_count;

  delete from public.ai_usage u where u.day < public.app_today() - 30;
  get diagnostics v_ai = row_count;

  return jsonb_build_object(
    'ran_at', now(),
    'stale_sessions_expired', v_stale,
    'game_sessions', v_sessions,
    'messages', v_messages,
    'class_join_attempts', v_attempts,
    'reports', v_reports,
    'content_reports', v_content_reports,
    'audit_log', v_audit,
    'push_subscriptions', v_push,
    'deleted_accounts', v_tombstones,
    'streak_reminders', v_reminders,
    'ai_usage', v_ai);
end;
$$;
comment on function public.purge_expired_data() is
  'Serviço/cron: retenção — game_sessions 90 d, messages 180 d, class_join_attempts 7 d, reports/content_reports resolvidos 365 d, audit_log 24 meses, push com ≥ 5 falhas, tombstones 60 d, streak_reminders 7 d, ai_usage 30 d.';

-- -------------------------------------------------------------------------------------
-- Jobs (cron.schedule com nome é idempotente: reagenda se já existir)
-- -------------------------------------------------------------------------------------
select cron.schedule(
  'bitenglish-purge-expired-data',
  '30 6 * * *',                     -- diário 06:30 UTC = 03:30 Brasília
  $$select public.purge_expired_data();$$
);

select cron.schedule(
  'bitenglish-weekly-class-champions',
  '5 3 * * 1',                      -- segunda 03:05 UTC = 00:05 Brasília
  $$select public.award_weekly_class_champions();$$
);
