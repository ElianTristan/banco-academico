# Notificaciones

La app conserva la tabla `notificaciones` existente. La migración `0020_notifications_materials_realtime.sql` agrega enlaces internos e idempotencia, avisos al enviar/aprobar/rechazar materiales, avisos por mensajes nuevos y publicación de cambios en Supabase Realtime. No la he aplicado a ningún proyecto.

## Avisos de ciclo escolar

Se reutiliza `academic_periods`, que ya contiene `starts_on`, `ends_on` e `is_current`; no se crea una segunda tabla de periodos. Vercel Cron revisa los ciclos una vez al día a las 09:00 de San Luis Potosí (15:00 UTC) y emite avisos 15, 7 y 1 día antes del cierre, además del día de inicio. Una clave única por periodo, aviso y destinatario hace que repetir el cron no duplique registros.

1. Revisa y aplica en Supabase las migraciones `0019_audit_log.sql` y después `0020_notifications_materials_realtime.sql`.
2. En Vercel → Project → Settings → Environment Variables, crea `CRON_SECRET` solo en **Production**. Usa una cadena aleatoria larga, distinta de todas las demás claves.
3. Despliega la rama a producción para que Vercel registre el cron de `vercel.json`. Vercel ejecuta Cron únicamente para deployments de producción y envía el secreto en `Authorization: Bearer …`.
4. Verifica la ruta en Vercel Logs. Las peticiones manuales sin el encabezado secreto deben responder `401`.

La campana recibe cambios en tiempo real mediante Supabase Realtime y conserva una actualización de respaldo cada 30 segundos. El contenido personal de las conversaciones no se guarda en la bitácora; las notificaciones de chat incluyen solo una vista previa corta del mensaje.
