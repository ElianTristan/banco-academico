-- Local migration only: not executed by this change.
-- Corresponding objects were found in the hosted database; review migration history before applying.
-- Extends the institutional policy to allow students to manage their own enrollment.
begin;
create table if not exists public.assistant_pending_actions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  tool_name text not null check (tool_name in ('crear_usuario','restablecer_contrasena','inscribir_materia','baja_materia')),
  arguments jsonb not null,
  summary text not null check (length(summary) <= 500),
  token_hash text not null check (length(token_hash) = 64),
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now(),
  check (expires_at <= created_at + interval '11 minutes')
);
create index if not exists assistant_pending_actions_owner on public.assistant_pending_actions(user_id,expires_at);
alter table public.assistant_pending_actions enable row level security;
revoke all on public.assistant_pending_actions from anon, authenticated;
grant select, insert on public.assistant_pending_actions to authenticated;
grant update(used_at) on public.assistant_pending_actions to authenticated;
drop policy if exists "read own Banky proposals" on public.assistant_pending_actions;
create policy "read own Banky proposals" on public.assistant_pending_actions for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "create own Banky proposals" on public.assistant_pending_actions;
create policy "create own Banky proposals" on public.assistant_pending_actions for insert to authenticated with check (
  user_id = (select auth.uid()) and used_at is null
  and exists(select 1 from public.profiles p where p.id = auth.uid() and p.is_active)
);
drop policy if exists "consume own Banky proposals once" on public.assistant_pending_actions;
create policy "consume own Banky proposals once" on public.assistant_pending_actions for update to authenticated
using (user_id = (select auth.uid()) and used_at is null and expires_at > now())
with check (user_id = (select auth.uid()) and used_at is not null);

-- Reads stay inside the authenticated student's career and current academic period.
drop policy if exists "students browse available groups" on public.groups;
create policy "students browse available groups" on public.groups for select to authenticated using (
  active and exists (
    select 1 from public.students st join public.subjects su on su.career_id = st.career_id
    join public.profiles p on p.id = st.id
    join public.academic_periods ap on ap.id = groups.period_id
    where st.id = auth.uid() and p.is_active and p.role = 'alumno'
      and su.id = groups.subject_id and su.active and ap.is_current
  )
);
drop policy if exists "students browse available schedules" on public.schedules;
create policy "students browse available schedules" on public.schedules for select to authenticated using (
  exists(select 1 from public.groups g where g.id = schedules.group_id and g.active)
);
drop policy if exists "students enroll themselves" on public.enrollments;
create policy "students enroll themselves" on public.enrollments for insert to authenticated with check (
  student_id = (select auth.uid()) and status = 'active'
  and exists(select 1 from public.profiles p where p.id = auth.uid() and p.role = 'alumno' and p.is_active)
  and exists(select 1 from public.groups g join public.academic_periods ap on ap.id = g.period_id where g.id = enrollments.group_id and g.active and ap.is_current)
);
drop policy if exists "students change own active enrollments" on public.enrollments;
create policy "students change own active enrollments" on public.enrollments for update to authenticated
using (student_id = (select auth.uid()) and status in ('active','withdrawn')
  and exists(select 1 from public.profiles p where p.id = auth.uid() and p.role = 'alumno' and p.is_active))
with check (student_id = (select auth.uid()) and status in ('active','withdrawn')
  and exists(select 1 from public.groups g join public.academic_periods ap on ap.id = g.period_id where g.id = enrollments.group_id and g.active and ap.is_current));
-- Ownership checks alone do not make enrollment/group identifiers immutable.
create or replace function public.banky_preserve_enrollment_identity() returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if current_user = 'authenticated' and not public.is_admin() and
    (new.student_id is distinct from old.student_id or new.group_id is distinct from old.group_id or new.id is distinct from old.id or new.enrolled_at is distinct from old.enrolled_at) then
    raise exception 'No puedes reasignar una inscripción';
  end if;
  return new;
end;
$$;
revoke all on function public.banky_preserve_enrollment_identity() from public, anon;
drop trigger if exists banky_preserve_enrollment_identity on public.enrollments;
create trigger banky_preserve_enrollment_identity before update on public.enrollments for each row execute function public.banky_preserve_enrollment_identity();

-- SECURITY INVOKER: this RPC uses the session and all of the policies above.
create or replace function public.banky_set_own_enrollment(target_group_id uuid, enroll boolean) returns boolean
language plpgsql security invoker set search_path = '' as $$
declare changed integer;
begin
  if auth.uid() is null or not exists(select 1 from public.profiles where id = auth.uid() and role = 'alumno' and is_active) then
    raise exception 'Se requiere una cuenta alumna activa';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 0));
  if enroll then
    if exists(select 1 from public.schedules desired join public.schedules current_schedule
      on desired.weekday = current_schedule.weekday and desired.starts_at < current_schedule.ends_at and desired.ends_at > current_schedule.starts_at
      join public.enrollments e on e.group_id = current_schedule.group_id
      where desired.group_id = target_group_id and e.student_id = auth.uid() and e.status = 'active' and e.group_id <> target_group_id) then
      raise exception 'El horario se cruza con tu carga actual';
    end if;
    insert into public.enrollments(student_id,group_id,status) values(auth.uid(),target_group_id,'active')
    on conflict (student_id,group_id) do update set status = 'active';
  else
    update public.enrollments set status = 'withdrawn' where student_id = auth.uid() and group_id = target_group_id and status = 'active';
  end if;
  get diagnostics changed = row_count;
  return changed > 0;
end;
$$;
revoke all on function public.banky_set_own_enrollment(uuid,boolean) from public, anon;
grant execute on function public.banky_set_own_enrollment(uuid,boolean) to authenticated;
commit;
