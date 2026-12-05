alter table public.materials add column if not exists archived_at timestamptz;
create index if not exists materials_archived_idx on public.materials(archived_at,created_at desc) where archived_at is not null;

drop policy if exists "visible materials" on public.materials;
create policy "visible materials" on public.materials for select to authenticated using (
  exists(select 1 from public.profiles active_profile where active_profile.id=auth.uid() and active_profile.is_active=true)
  and (public.is_admin() or (archived_at is null and (created_by=auth.uid() or
  (status in ('Aprobado','Verificado') and (group_id is null or public.is_enrolled_in(group_id) or public.is_teacher_of(group_id))))))
);

create or replace function public.list_visible_material_authors(target_material_ids uuid[])
returns table(material_id uuid, author_name text, author_role public.app_role)
language sql stable security definer set search_path=public,pg_temp set row_security=off as $$
  select m.id,coalesce(nullif(trim(concat(p.first_name,' ',p.last_name)),''),'Comunidad académica'),p.role
    from public.materials m join public.profiles p on p.id=m.created_by and p.is_active=true
   where auth.uid() is not null and exists(select 1 from public.profiles a where a.id=auth.uid() and a.is_active=true)
     and coalesce(array_length(target_material_ids,1),0)<=500
     and m.id=any(coalesce(target_material_ids,'{}'::uuid[]))
     and (public.is_admin() or (m.archived_at is null and (m.created_by=auth.uid() or
       (m.status in ('Aprobado','Verificado') and (m.group_id is null or public.is_enrolled_in(m.group_id) or public.is_teacher_of(m.group_id))))))
$$;
revoke all on function public.list_visible_material_authors(uuid[]) from public,anon;
grant execute on function public.list_visible_material_authors(uuid[]) to authenticated;

drop policy if exists "authorized users read approved material files" on storage.objects;
create policy "authorized users read approved material files" on storage.objects for select to authenticated using(
  bucket_id='academic-materials' and exists(
    select 1 from public.materials m where m.storage_path=name and (
      exists(select 1 from public.profiles active_profile where active_profile.id=auth.uid() and active_profile.is_active=true)
      and (public.is_admin() or (m.archived_at is null and (m.created_by=auth.uid() or
      (m.status in ('Aprobado','Verificado') and (m.group_id is null or public.is_enrolled_in(m.group_id) or public.is_teacher_of(m.group_id))))))
    )
  )
);
