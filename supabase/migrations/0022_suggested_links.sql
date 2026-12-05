create table if not exists public.enlaces (
  id uuid primary key default gen_random_uuid(),
  titulo text not null check(length(trim(titulo)) between 3 and 180),
  url text not null check(length(url)<=2048),
  url_normalizada text generated always as (
    lower(split_part(trim(url),'/',1)) || '//' || lower(split_part(trim(url),'/',3)) ||
    coalesce(regexp_replace(substring(trim(url) from '^[^:]+://[^/]+(.*)$'),'/+$',''),'')
  ) stored,
  descripcion text not null default '' check(length(descripcion)<=2000),
  categoria text not null check(categoria in ('libro','foro','articulo','video','otro')),
  materia_id uuid references public.subjects(id) on delete set null,
  materia_nombre text,
  etiquetas text[] not null default '{}',
  autor_id uuid not null references public.profiles(id) on delete restrict,
  autor_nombre text not null,
  autor_rol public.app_role not null,
  estado text not null default 'pendiente' check(estado in ('pendiente','aprobado','rechazado')),
  revisado_por uuid references public.profiles(id),
  revisado_en timestamptz,
  created_at timestamptz not null default now(),
  archived_at timestamptz,
  constraint enlaces_url_protocol_check check(url ~* '^https?://[^[:space:]]+$')
);
create unique index if not exists enlaces_url_normalizada_uidx on public.enlaces(url_normalizada);
create index if not exists enlaces_status_created_idx on public.enlaces(estado,created_at desc);
create index if not exists enlaces_subject_idx on public.enlaces(materia_id,estado);

alter table public.enlaces enable row level security;
revoke all on public.enlaces from anon,authenticated;
grant select,insert,delete on public.enlaces to authenticated;
grant update(estado,revisado_por,revisado_en) on public.enlaces to authenticated;
drop policy if exists "authenticated read approved or own links" on public.enlaces;
create policy "authenticated read approved or own links" on public.enlaces for select to authenticated
using(exists(select 1 from public.profiles p where p.id=auth.uid() and p.is_active=true) and (estado='aprobado' or autor_id=auth.uid() or public.is_admin() or public.current_role()='docente'));
drop policy if exists "students suggest and teachers publish links" on public.enlaces;
create policy "students suggest and teachers publish links" on public.enlaces for insert to authenticated
with check(autor_id=auth.uid()
  and exists(select 1 from public.profiles p where p.id=auth.uid() and p.is_active=true and p.role=autor_rol and coalesce(nullif(trim(concat(p.first_name,' ',p.last_name)),''),'Comunidad académica')=autor_nombre)
  and (materia_id is null or exists(select 1 from public.subjects s where s.id=materia_id and s.name=materia_nombre))
  and ((public.current_role()='alumno' and estado='pendiente') or (public.current_role()='docente' and estado='aprobado')));
drop policy if exists "teachers and admins moderate links" on public.enlaces;
create policy "teachers and admins moderate links" on public.enlaces for update to authenticated
using(public.current_role()='docente' or public.is_admin())
with check(public.current_role()='docente' or public.is_admin());
drop policy if exists "admins delete links" on public.enlaces;
create policy "admins delete links" on public.enlaces for delete to authenticated using(public.is_admin());

create table if not exists public.enlaces_reportes (
  id uuid primary key default gen_random_uuid(),
  enlace_id uuid not null references public.enlaces(id) on delete cascade,
  reportante_id uuid not null references public.profiles(id) on delete cascade,
  motivo text not null check(length(trim(motivo)) between 3 and 500),
  estado text not null default 'abierto' check(estado in ('abierto','resuelto','descartado')),
  created_at timestamptz not null default now(),
  unique(enlace_id,reportante_id)
);
alter table public.enlaces_reportes enable row level security;
revoke all on public.enlaces_reportes from anon,authenticated;
grant select,insert,update on public.enlaces_reportes to authenticated;
create policy "users report approved links" on public.enlaces_reportes for insert to authenticated
with check(reportante_id=auth.uid() and exists(select 1 from public.profiles p where p.id=auth.uid() and p.is_active=true) and exists(select 1 from public.enlaces e where e.id=enlace_id and e.estado='aprobado' and e.archived_at is null));
create policy "reporters and moderators read reports" on public.enlaces_reportes for select to authenticated
using(reportante_id=auth.uid() or public.current_role()='docente' or public.is_admin());
create policy "moderators resolve link reports" on public.enlaces_reportes for update to authenticated
using(public.current_role()='docente' or public.is_admin()) with check(public.current_role()='docente' or public.is_admin());
