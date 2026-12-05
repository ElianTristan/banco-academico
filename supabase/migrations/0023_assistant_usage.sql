create table if not exists public.assistant_daily_usage (
  user_id uuid not null references public.profiles(id) on delete cascade,
  usage_date date not null default (now() at time zone 'utc')::date,
  request_count integer not null default 0 check(request_count between 0 and 20),
  last_action text,
  last_result text check(last_result is null or last_result in ('correcto','fallido')),
  updated_at timestamptz not null default now(),
  primary key(user_id,usage_date)
);
alter table public.assistant_daily_usage enable row level security;
revoke all on public.assistant_daily_usage from anon,authenticated;
grant select on public.assistant_daily_usage to authenticated;
create policy "admins read assistant usage" on public.assistant_daily_usage for select to authenticated using(public.is_admin());

create or replace function public.reserve_assistant_request()
returns boolean language plpgsql security definer set search_path=public,pg_temp set row_security=off as $$
declare affected integer;
begin
  if auth.uid() is null or not exists(select 1 from public.profiles where id=auth.uid() and is_active=true) then
    return false;
  end if;
  insert into public.assistant_daily_usage(user_id,usage_date,request_count)
  values(auth.uid(),(now() at time zone 'utc')::date,1)
  on conflict(user_id,usage_date) do update
    set request_count=assistant_daily_usage.request_count+1,updated_at=now()
    where assistant_daily_usage.request_count<20;
  get diagnostics affected=row_count;
  return affected=1;
end;
$$;
revoke all on function public.reserve_assistant_request() from public,anon;
grant execute on function public.reserve_assistant_request() to authenticated;
