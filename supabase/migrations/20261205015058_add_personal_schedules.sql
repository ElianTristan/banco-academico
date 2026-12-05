create table public.personal_schedule_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 120),
  weekday smallint not null check (weekday between 1 and 7),
  starts_at time not null,
  ends_at time not null,
  location text not null default '' check (length(location) <= 120),
  notes text not null default '' check (length(notes) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

create index personal_schedule_user_weekday_idx
  on public.personal_schedule_items(user_id, weekday, starts_at);

alter table public.personal_schedule_items enable row level security;
revoke all on public.personal_schedule_items from anon, authenticated;
grant select, insert, update, delete on public.personal_schedule_items to authenticated;

create policy "users manage their personal schedule"
  on public.personal_schedule_items for all to authenticated
  using (
    user_id = auth.uid()
    and public.current_role() in ('alumno', 'docente')
  )
  with check (
    user_id = auth.uid()
    and public.current_role() in ('alumno', 'docente')
  );

