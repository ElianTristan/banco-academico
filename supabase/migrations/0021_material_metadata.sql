-- Metadatos de material y lectura mínima del autor para recursos visibles.
alter table public.materials
  add column if not exists file_size bigint;

alter table public.materials
  drop constraint if exists materials_file_size_check;
alter table public.materials
  add constraint materials_file_size_check
  check (file_size is null or file_size between 1 and 26214400);

create or replace function public.list_visible_material_authors(target_material_ids uuid[])
returns table(material_id uuid, author_name text, author_role public.app_role)
language sql stable security definer set search_path=public,pg_temp set row_security=off as $$
  select m.id,
         coalesce(nullif(trim(concat(p.first_name,' ',p.last_name)),''),'Comunidad académica'),
         p.role
    from public.materials m
    join public.profiles p on p.id=m.created_by and p.is_active=true
   where auth.uid() is not null
     and coalesce(array_length(target_material_ids,1),0)<=500
     and m.id=any(coalesce(target_material_ids,'{}'::uuid[]))
     and (public.is_admin() or m.created_by=auth.uid()
       or (m.status in ('Aprobado','Verificado') and (m.group_id is null or public.is_enrolled_in(m.group_id) or public.is_teacher_of(m.group_id))))
$$;
revoke all on function public.list_visible_material_authors(uuid[]) from public,anon;
grant execute on function public.list_visible_material_authors(uuid[]) to authenticated;
