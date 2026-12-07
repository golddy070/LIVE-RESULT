-- LIVE RESULT Emergency Backup System
-- Apply after the existing emergency_weekly_results and emergency_publish_log tables exist.
-- All times and market-day boundaries use Asia/Kolkata (IST).

create table if not exists public.emergency_market_day_locks (
  market_id text not null,
  result_date date not null,
  lock_reason text not null default 'manual_result',
  locked_at timestamptz not null default now(),
  primary key (market_id, result_date)
);
alter table public.emergency_market_day_locks enable row level security;
drop policy if exists emergency_market_day_locks_admin_all on public.emergency_market_day_locks;
create policy emergency_market_day_locks_admin_all
  on public.emergency_market_day_locks for all to authenticated
  using ((auth.jwt() ->> 'email') = 'golddy070@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'golddy070@gmail.com');
grant select, insert, update, delete on public.emergency_market_day_locks to authenticated;

-- Shared helper: replace or append one date in a market's chart history.
create or replace function public.lr_emergency_upsert_chart_day(
  p_market jsonb, p_date date, p_value text, p_notes text
) returns jsonb
language plpgsql immutable
set search_path = public
as $$
declare
  v_history jsonb := coalesce(p_market->'chartHistory', '[]'::jsonb);
  v_next jsonb;
begin
  if jsonb_typeof(v_history) <> 'array' then v_history := '[]'::jsonb; end if;
  select coalesce(jsonb_agg(item order by ord), '[]'::jsonb)
    into v_next
    from jsonb_array_elements(v_history) with ordinality as h(item, ord)
   where item->>'date' is distinct from p_date::text;
  v_next := v_next || jsonb_build_array(jsonb_build_object(
    'date', p_date::text, 'value', p_value, 'notes', p_notes
  ));
  return jsonb_set(coalesce(p_market, '{}'::jsonb), '{chartHistory}', v_next, true);
end;
$$;

-- Manual publishing and its emergency lock happen in the SAME transaction.
create or replace function public.publish_manual_market_result(
  p_market_id text, p_result_date date, p_value text, p_notes text default 'Manual admin result'
) returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_data jsonb;
  v_market jsonb;
  v_markets jsonb;
  v_idx integer;
begin
  if (auth.jwt()->>'email') is distinct from 'golddy070@gmail.com' then
    raise exception 'Not authorized';
  end if;
  if nullif(trim(p_market_id), '') is null or nullif(trim(p_value), '') is null then
    raise exception 'Market and result are required';
  end if;

  select data into v_data from public.live_result_data where id = 1 for update;
  if v_data is null then raise exception 'LIVE RESULT data row is missing'; end if;
  select (ordinality - 1)::integer, item
    into v_idx, v_market
    from jsonb_array_elements(coalesce(v_data->'markets','[]'::jsonb))
         with ordinality as m(item, ordinality)
   where item->>'id' = p_market_id;
  if v_idx is null then raise exception 'Market not found'; end if;

  v_market := jsonb_set(v_market, '{result}', to_jsonb(trim(p_value)), true);
  v_market := jsonb_set(v_market, '{resultDate}', to_jsonb(p_result_date::text), true);
  v_market := public.lr_emergency_upsert_chart_day(v_market, p_result_date, trim(p_value), coalesce(p_notes,'Manual admin result'));
  v_markets := jsonb_set(v_data->'markets', array[v_idx::text], v_market, false);
  v_data := jsonb_set(v_data, '{markets}', v_markets, true);
  update public.live_result_data
     set data = v_data, updated_at = now()
   where id = 1;

  insert into public.emergency_market_day_locks(market_id,result_date,lock_reason)
  values (p_market_id,p_result_date,'manual_result')
  on conflict (market_id,result_date) do nothing;

  update public.emergency_publish_log
     set opening_status = case when opening_status='published' then opening_status else 'manual_skipped' end,
         closing_status = case when closing_status='published' then closing_status else 'manual_skipped' end,
         updated_at = now()
   where market_id = p_market_id and result_date = p_result_date;

  return jsonb_build_object('ok',true,'market_id',p_market_id,'result_date',p_result_date,'manual_locked',true);
end;
$$;
revoke all on function public.publish_manual_market_result(text,date,text,text) from public, anon;
grant execute on function public.publish_manual_market_result(text,date,text,text) to authenticated;

-- Called only by the trusted server-side scheduler (service role).
-- It checks the market's current active + 5/6/7-day settings before selecting a backup.
create or replace function public.process_emergency_market(p_market_id text)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_data jsonb;
  v_market jsonb;
  v_markets jsonb;
  v_idx integer;
  v_market_date date;
  v_iso_day integer;
  v_days integer;
  v_open time;
  v_close time;
  v_open_due timestamptz;
  v_close_due timestamptz;
  v_cfg public.emergency_weekly_results%rowtype;
  v_log public.emergency_publish_log%rowtype;
  v_week_start date;
  v_selected text;
  v_open_value text;
  v_now timestamptz := now();
begin
  if current_setting('request.jwt.claim.role', true) is distinct from 'service_role' then
    raise exception 'Service role required';
  end if;

  -- Serialize with all other publishers by locking the single LIVE RESULT data row.
  select data into v_data from public.live_result_data where id=1 for update;
  if v_data is null then return jsonb_build_object('status','missing_data'); end if;

  -- Existing global market-day boundary: before 02:00 IST belongs to yesterday.
  v_market_date := (v_now at time zone 'Asia/Kolkata')::date;
  if (v_now at time zone 'Asia/Kolkata')::time < time '02:00' then
    v_market_date := v_market_date - 1;
  end if;
  v_iso_day := extract(isodow from v_market_date)::integer;

  select (ordinality-1)::integer, item
    into v_idx, v_market
    from jsonb_array_elements(coalesce(v_data->'markets','[]'::jsonb))
         with ordinality as m(item, ordinality)
   where item->>'id'=p_market_id;
  if v_idx is null then return jsonb_build_object('status','market_missing'); end if;

  if coalesce((v_market->>'active')::boolean,true) is false then
    return jsonb_build_object('status','market_inactive');
  end if;
  v_days := case when (v_market->>'daysPerWeek') in ('5','6','7')
                 then (v_market->>'daysPerWeek')::integer else 7 end;
  if (v_days=5 and v_iso_day>5) or (v_days=6 and v_iso_day>6) then
    return jsonb_build_object('status','weekly_off','market_date',v_market_date);
  end if;

  if exists(select 1 from public.emergency_market_day_locks
             where market_id=p_market_id and result_date=v_market_date) then
    update public.emergency_publish_log
       set opening_status=case when opening_status='published' then opening_status else 'manual_skipped' end,
           closing_status=case when closing_status='published' then closing_status else 'manual_skipped' end,
           updated_at=now()
     where market_id=p_market_id and result_date=v_market_date;
    return jsonb_build_object('status','manual_locked','market_date',v_market_date);
  end if;

  select * into v_cfg from public.emergency_weekly_results where market_id=p_market_id;
  if not found or not v_cfg.enabled then return jsonb_build_object('status','emergency_disabled'); end if;
  if jsonb_typeof(v_cfg.weekly_results)<>'array' or jsonb_array_length(v_cfg.weekly_results)<v_days then
    return jsonb_build_object('status','backup_pool_incomplete','required',v_days);
  end if;
  if exists (select 1 from jsonb_array_elements_text(v_cfg.weekly_results) as pool(candidate) where candidate !~ '^\\d{3}-\\d{2}-\\d{3}

  v_open := coalesce(nullif(v_market->>'openTime','')::time, time '00:00');
  v_close := coalesce(nullif(v_market->>'closeTime','')::time, time '23:59');
  v_open_due := make_timestamptz(extract(year from v_market_date)::int,extract(month from v_market_date)::int,extract(day from v_market_date)::int,
                                extract(hour from v_open)::int,extract(minute from v_open)::int,0,'Asia/Kolkata')
                + make_interval(mins=>greatest(0,least(180,v_cfg.opening_delay_minutes)));
  v_close_due := make_timestamptz(extract(year from v_market_date)::int,extract(month from v_market_date)::int,extract(day from v_market_date)::int,
                                 extract(hour from v_close)::int,extract(minute from v_close)::int,0,'Asia/Kolkata');
  if v_close <= v_open then v_close_due := v_close_due + interval '1 day'; end if;
  v_close_due := v_close_due + make_interval(mins=>greatest(0,least(180,v_cfg.closing_delay_minutes)));
  -- Preserve the intended opening-then-closing sequence even if delays are configured unusually.
  if v_close_due < v_open_due then v_close_due := v_open_due; end if;
  v_week_start := v_market_date - (extract(isodow from v_market_date)::integer-1);

  select * into v_log from public.emergency_publish_log
   where market_id=p_market_id and result_date=v_market_date for update;
  if not found then
    if v_now < v_open_due then return jsonb_build_object('status','waiting_for_opening_due','due_at',v_open_due); end if;
    select candidate into v_selected
      from jsonb_array_elements_text(v_cfg.weekly_results) as pool(candidate)
     where not exists (
       select 1 from public.emergency_publish_log used
        where used.market_id=p_market_id and used.week_start=v_week_start and used.selected_result=pool.candidate
     )
     order by random() limit 1;
    if v_selected is null then return jsonb_build_object('status','weekly_pool_exhausted'); end if;
    insert into public.emergency_publish_log(
      market_id,market_name,result_date,week_start,selected_result,
      opening_due_at,closing_due_at,opening_status,closing_status
    ) values (
      p_market_id,coalesce(v_market->>'name',v_cfg.market_name),v_market_date,v_week_start,v_selected,
      v_open_due,v_close_due,'pending','pending'
    ) returning * into v_log;
  end if;

  if v_log.opening_status='pending' and v_now>=v_log.opening_due_at then
    v_open_value := split_part(v_log.selected_result,'-',1)||'-'||left(split_part(v_log.selected_result,'-',2),1);
    v_market := jsonb_set(v_market,'{result}',to_jsonb(v_open_value),true);
    v_market := jsonb_set(v_market,'{resultDate}',to_jsonb(v_market_date::text),true);
    v_market := public.lr_emergency_upsert_chart_day(v_market,v_market_date,v_open_value,'Emergency opening backup');
    v_log.opening_status := 'published';
    v_log.opening_published_at := now();
  end if;

  if v_log.closing_status='pending' and v_now>=v_log.closing_due_at then
    v_market := jsonb_set(v_market,'{result}',to_jsonb(v_log.selected_result),true);
    v_market := jsonb_set(v_market,'{resultDate}',to_jsonb(v_market_date::text),true);
    v_market := public.lr_emergency_upsert_chart_day(v_market,v_market_date,v_log.selected_result,'Emergency closing backup');
    v_log.closing_status := 'published';
    v_log.closing_published_at := now();
  end if;

  v_markets := jsonb_set(v_data->'markets',array[v_idx::text],v_market,false);
  v_data := jsonb_set(v_data,'{markets}',v_markets,true);
  update public.live_result_data set data=v_data,updated_at=now() where id=1;
  update public.emergency_publish_log
     set opening_status=v_log.opening_status,closing_status=v_log.closing_status,
         opening_published_at=v_log.opening_published_at,closing_published_at=v_log.closing_published_at,
         updated_at=now()
   where market_id=p_market_id and result_date=v_market_date;

  return jsonb_build_object('status','processed','market_id',p_market_id,'market_date',v_market_date,
                            'opening_status',v_log.opening_status,'closing_status',v_log.closing_status);
end;
$$;
revoke all on function public.process_emergency_market(text) from public, anon, authenticated;
grant execute on function public.process_emergency_market(text) to service_role;

-- Internal chart helper is not an API endpoint.
revoke all on function public.lr_emergency_upsert_chart_day(jsonb,date,text,text) from public, anon, authenticated, service_role;
) then
    return jsonb_build_object('status','backup_pool_invalid_format');
  end if;

  v_open := coalesce(nullif(v_market->>'openTime','')::time, time '00:00');
  v_close := coalesce(nullif(v_market->>'closeTime','')::time, time '23:59');
  v_open_due := make_timestamptz(extract(year from v_market_date)::int,extract(month from v_market_date)::int,extract(day from v_market_date)::int,
                                extract(hour from v_open)::int,extract(minute from v_open)::int,0,'Asia/Kolkata')
                + make_interval(mins=>greatest(0,least(180,v_cfg.opening_delay_minutes)));
  v_close_due := make_timestamptz(extract(year from v_market_date)::int,extract(month from v_market_date)::int,extract(day from v_market_date)::int,
                                 extract(hour from v_close)::int,extract(minute from v_close)::int,0,'Asia/Kolkata');
  if v_close <= v_open then v_close_due := v_close_due + interval '1 day'; end if;
  v_close_due := v_close_due + make_interval(mins=>greatest(0,least(180,v_cfg.closing_delay_minutes)));
  v_week_start := v_market_date - (extract(isodow from v_market_date)::integer-1);

  select * into v_log from public.emergency_publish_log
   where market_id=p_market_id and result_date=v_market_date for update;
  if not found then
    if v_now < v_open_due then return jsonb_build_object('status','waiting_for_opening_due','due_at',v_open_due); end if;
    select candidate into v_selected
      from jsonb_array_elements_text(v_cfg.weekly_results) as pool(candidate)
     where not exists (
       select 1 from public.emergency_publish_log used
        where used.market_id=p_market_id and used.week_start=v_week_start and used.selected_result=pool.candidate
     )
     order by random() limit 1;
    if v_selected is null then return jsonb_build_object('status','weekly_pool_exhausted'); end if;
    insert into public.emergency_publish_log(
      market_id,market_name,result_date,week_start,selected_result,
      opening_due_at,closing_due_at,opening_status,closing_status
    ) values (
      p_market_id,coalesce(v_market->>'name',v_cfg.market_name),v_market_date,v_week_start,v_selected,
      v_open_due,v_close_due,'pending','pending'
    ) returning * into v_log;
  end if;

  if v_log.opening_status='pending' and v_now>=v_log.opening_due_at then
    v_open_value := split_part(v_log.selected_result,'-',1)||'-'||left(split_part(v_log.selected_result,'-',2),1);
    v_market := jsonb_set(v_market,'{result}',to_jsonb(v_open_value),true);
    v_market := jsonb_set(v_market,'{resultDate}',to_jsonb(v_market_date::text),true);
    v_market := public.lr_emergency_upsert_chart_day(v_market,v_market_date,v_open_value,'Emergency opening backup');
    v_log.opening_status := 'published';
    v_log.opening_published_at := now();
  end if;

  if v_log.closing_status='pending' and v_now>=v_log.closing_due_at then
    v_market := jsonb_set(v_market,'{result}',to_jsonb(v_log.selected_result),true);
    v_market := jsonb_set(v_market,'{resultDate}',to_jsonb(v_market_date::text),true);
    v_market := public.lr_emergency_upsert_chart_day(v_market,v_market_date,v_log.selected_result,'Emergency closing backup');
    v_log.closing_status := 'published';
    v_log.closing_published_at := now();
  end if;

  v_markets := jsonb_set(v_data->'markets',array[v_idx::text],v_market,false);
  v_data := jsonb_set(v_data,'{markets}',v_markets,true);
  update public.live_result_data set data=v_data,updated_at=now() where id=1;
  update public.emergency_publish_log
     set opening_status=v_log.opening_status,closing_status=v_log.closing_status,
         opening_published_at=v_log.opening_published_at,closing_published_at=v_log.closing_published_at,
         updated_at=now()
   where market_id=p_market_id and result_date=v_market_date;

  return jsonb_build_object('status','processed','market_id',p_market_id,'market_date',v_market_date,
                            'opening_status',v_log.opening_status,'closing_status',v_log.closing_status);
end;
$$;
revoke all on function public.process_emergency_market(text) from public, anon, authenticated;
grant execute on function public.process_emergency_market(text) to service_role;

-- Internal chart helper is not an API endpoint.
revoke all on function public.lr_emergency_upsert_chart_day(jsonb,date,text,text) from public, anon, authenticated, service_role;
