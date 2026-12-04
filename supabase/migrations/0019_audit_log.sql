-- Bitácora estructurada e inmutable para acciones de la aplicación.
create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  actor_id uuid references public.profiles(id) on delete set null,
  actor_nombre text not null default 'Sistema',
  actor_rol text not null default 'sistema',
  accion text not null,
  modulo text not null,
  recurso_tipo text,
  recurso_id text,
  antes jsonb,
  despues jsonb,
  ip inet,
  user_agent text,
  resultado text not null default 'correcto' check (resultado in ('correcto','fallido')),
  mensaje_error text
);

create index if not exists audit_log_created_at_idx on public.audit_log(created_at desc);
create index if not exists audit_log_actor_created_idx on public.audit_log(actor_id,created_at desc);
create index if not exists audit_log_module_action_idx on public.audit_log(modulo,accion,created_at desc);
create index if not exists audit_log_result_created_idx on public.audit_log(resultado,created_at desc);

alter table public.audit_log enable row level security;
revoke all on public.audit_log from anon, authenticated;
grant select on public.audit_log to authenticated;
grant insert on public.audit_log to service_role;
drop policy if exists "administrators read audit log" on public.audit_log;
create policy "administrators read audit log" on public.audit_log
  for select to authenticated using (public.is_admin());

create or replace function public.registrar_evento(
  target_actor_id uuid,
  target_actor_nombre text,
  target_actor_rol text,
  target_accion text,
  target_modulo text,
  target_recurso_tipo text default null,
  target_recurso_id text default null,
  target_antes jsonb default null,
  target_despues jsonb default null,
  target_ip inet default null,
  target_user_agent text default null,
  target_resultado text default 'correcto',
  target_mensaje_error text default null
) returns uuid
language plpgsql
set search_path = public
as $$
declare new_id uuid;
begin
  if target_resultado not in ('correcto','fallido') then
    raise exception 'El resultado de auditoría no es válido';
  end if;
  insert into public.audit_log (
    actor_id,actor_nombre,actor_rol,accion,modulo,recurso_tipo,recurso_id,
    antes,despues,ip,user_agent,resultado,mensaje_error
  ) values (
    target_actor_id,left(coalesce(nullif(btrim(target_actor_nombre),''),'Sistema'),160),
    left(coalesce(nullif(btrim(target_actor_rol),''),'sistema'),40),
    left(btrim(target_accion),120),left(btrim(target_modulo),80),
    left(target_recurso_tipo,80),left(target_recurso_id,180),target_antes,target_despues,
    target_ip,left(target_user_agent,1000),target_resultado,left(target_mensaje_error,1000)
  ) returning id into new_id;
  return new_id;
end;
$$;

revoke all on function public.registrar_evento(uuid,text,text,text,text,text,text,jsonb,jsonb,inet,text,text,text) from public,anon,authenticated;
grant execute on function public.registrar_evento(uuid,text,text,text,text,text,text,jsonb,jsonb,inet,text,text,text) to service_role;

comment on table public.audit_log is 'Bitácora de auditoría: inserción desde servidor y lectura administrativa sin edición ni borrado.';
