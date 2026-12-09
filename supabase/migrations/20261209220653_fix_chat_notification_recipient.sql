-- Fix undefined_column (42703) in the message notification trigger.
-- profiles uses id; user_id belongs to chat_participants.
-- Preserve the existing trigger, access controls, and notification behavior.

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
  select recipient.id,'mensaje_nuevo',
    coalesce(nullif(conversation.title,''),nullif(trim(concat(sender.first_name,' ',sender.last_name)),''),'Mensaje nuevo'),
    case when coalesce(new.body,'')='' then 'Envió un archivo adjunto.' else left(new.body,180) end,
    sender.id,coalesce(nullif(trim(concat(sender.first_name,' ',sender.last_name)),''),'Comunidad académica'),sender.role,
    null,
    case when recipient.role='administrador' then '/admin/mensajes' when recipient.role='docente' then '/docente/mensajes' else '/alumno/mensajes' end || '?conversation=' || new.conversation_id::text,
    'chat:' || new.id::text || ':' || recipient.id::text
  from public.chat_participants participant
  join public.profiles recipient on recipient.id=participant.user_id and recipient.is_active=true
  where participant.conversation_id=new.conversation_id and participant.user_id<>new.sender_id and sender.id is not null
  on conflict (event_key) do nothing;
  return new;
end;
$$;
revoke all on function public.notify_chat_message_recipient() from public,anon,authenticated;
