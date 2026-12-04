-- Amplía las notificaciones existentes sin cambiar la bandeja de tareas y avisos.
alter table public.notificaciones
  add column if not exists enlace text,
  add column if not exists event_key text;

alter table public.notificaciones drop constraint if exists notificaciones_tipo_check;
alter table public.notificaciones add constraint notificaciones_tipo_check
  check (tipo in ('tarea','anuncio','material_subido','material_resuelto','periodo_cierre','periodo_inicio','mensaje_nuevo','respaldo'));
create unique index if not exists notificaciones_event_key_uidx
  on public.notificaciones(event_key);

create or replace function public.notify_material_events()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare
  author public.profiles%rowtype;
  reviewer public.profiles%rowtype;
begin
  if tg_op = 'INSERT' and new.status = 'Pendiente' then
    select * into author from public.profiles where id = new.created_by;
    insert into public.notificaciones (
      usuario_destino_id,tipo,titulo,mensaje,remitente_id,remitente_nombre,remitente_rol,post_id,enlace,event_key
    )
    select admin.id,'material_subido','Nuevo material para revisar',
      coalesce(nullif(trim(concat(author.first_name,' ',author.last_name)),''),'La comunidad') || ' envió “' || new.title || '”.',
      author.id,coalesce(nullif(trim(concat(author.first_name,' ',author.last_name)),''),'Comunidad académica'),
      author.role,null,'/admin/materiales','material:' || new.id::text || ':pendiente:' || admin.id::text
    from public.profiles admin where admin.role='administrador' and admin.is_active=true and author.id is not null
    on conflict (event_key) do nothing;
  elsif tg_op = 'UPDATE' and new.status is distinct from old.status and new.status in ('Aprobado','Rechazado') then
    select * into reviewer from public.profiles where id = new.reviewed_by;
    select * into author from public.profiles where id = new.created_by;
    if author.id is not null then
      insert into public.notificaciones (
        usuario_destino_id,tipo,titulo,mensaje,remitente_id,remitente_nombre,remitente_rol,post_id,enlace,event_key
      ) values (
        author.id,'material_resuelto',
        case when new.status='Aprobado' then 'Material aprobado' else 'Material revisado' end,
        'Tu material “' || new.title || '” fue ' || lower(new.status) || '.',
        coalesce(reviewer.id,author.id),coalesce(nullif(trim(concat(reviewer.first_name,' ',reviewer.last_name)),''),'Administración'),
        coalesce(reviewer.role,'administrador'),null,
        case when author.role='docente' then '/docente/mis-materiales' else '/alumno/mis-materiales' end,
        'material:' || new.id::text || ':estado:' || new.status
      ) on conflict (event_key) do nothing;
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.notify_material_events() from public,anon,authenticated;
drop trigger if exists materials_notify_events on public.materials;
create trigger materials_notify_events after insert or update of status on public.materials
  for each row execute function public.notify_material_events();

create or replace function public.notify_chat_message_recipient()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare
  sender public.profiles%rowtype;
  conversation public.chat_conversations%rowtype;
begin
  select * into sender from public.profiles where id=new.sender_id;
  select * into conversation from public.chat_conversations where id=new.conversation_id;
  insert into public.notificaciones (
    usuario_destino_id,tipo,titulo,mensaje,remitente_id,remitente_nombre,remitente_rol,post_id,enlace,event_key
  )
  select recipient.user_id,'mensaje_nuevo',
    coalesce(nullif(conversation.title,''),nullif(trim(concat(sender.first_name,' ',sender.last_name)),''),'Mensaje nuevo'),
    case when coalesce(new.body,'')='' then 'Envió un archivo adjunto.' else left(new.body,180) end,
    sender.id,coalesce(nullif(trim(concat(sender.first_name,' ',sender.last_name)),''),'Comunidad académica'),sender.role,
    null,
    case when recipient.role='administrador' then '/admin/mensajes' when recipient.role='docente' then '/docente/mensajes' else '/alumno/mensajes' end || '?conversation=' || new.conversation_id::text,
    'chat:' || new.id::text || ':' || recipient.user_id::text
  from public.chat_participants participant
  join public.profiles recipient on recipient.id=participant.user_id and recipient.is_active=true
  where participant.conversation_id=new.conversation_id and participant.user_id<>new.sender_id and sender.id is not null
  on conflict (event_key) do nothing;
  return new;
end;
$$;
revoke all on function public.notify_chat_message_recipient() from public,anon,authenticated;
drop trigger if exists chat_messages_notify_recipient on public.chat_messages;
create trigger chat_messages_notify_recipient after insert on public.chat_messages
  for each row execute function public.notify_chat_message_recipient();

do $$ begin
  if exists (select 1 from pg_publication where pubname='supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables where pubname='supabase_realtime'
         and schemaname='public' and tablename='notificaciones'
     ) then
    alter publication supabase_realtime add table public.notificaciones;
  end if;
end $$;
