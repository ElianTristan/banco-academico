# Asistente académico

## Proveedores y secretos

El endpoint `/api/chat` usa Gemini como proveedor principal y Groq como respaldo si Gemini falla o limita la solicitud. Las claves solo se leen en el servidor. En Vercel → Project → Settings → Environment Variables crea:

- `GEMINI_API_KEY`: genera una clave en [Google AI Studio](https://aistudio.google.com/app/apikey).
- `GROQ_API_KEY`: genera una clave en [Groq Console](https://console.groq.com/keys).

Guarda ambas como secretos para Production y Preview; nunca uses prefijo `NEXT_PUBLIC_`. Vuelve a desplegar después de guardarlas. Gemini tiene modelos y cuotas gratuitas publicados, sujetos a cambios, disponibilidad del proyecto y límites de solicitudes. Revisa las cuotas en AI Studio. Si ambas claves faltan, el widget informa que el asistente no está configurado y el resto de la app sigue funcionando.

Aplica `supabase/migrations/0023_assistant_usage.sql` para limitar a 20 consultas por usuario y día en PostgreSQL. La función reserva cada consulta de forma atómica. El contenido de la conversación solo vive en el estado del navegador; no guardamos prompts ni respuestas. La bitácora registra el proveedor y nombres de herramientas usadas, sin el texto de la consulta.

## Datos y acciones

El endpoint recibe solo el mensaje actual; no envía el perfil, correo, matrícula ni calificaciones. El código elimina patrones de correo y secuencias numéricas largas antes de llamar al proveedor. Aun así, no escribas nombres u otros datos personales en el chat. La pregunta y resultados mínimos de materiales/enlaces se envían al proveedor externo para generar la respuesta.

Las herramientas consultan datos usando la sesión autenticada y RLS. La lista de rutas se define por rol en el servidor; las herramientas solo proponen navegación, búsqueda o lectura. No hay herramientas que aprueben, editen o borren datos. El texto final se transmite por streaming y las rutas permitidas aparecen como botones.

## Comprobación manual

1. Configura las dos claves en un Preview de Vercel y aplica la migración 0023 en Supabase.
2. Entra como alumno, docente y administrador; abre el botón flotante.
3. Pregunta por un material, enlaces, materiales pendientes y una sección; usa el botón de navegación que aparece.
4. Comprueba que se bloquea la consulta 21 del día y que un rol no recibe resultados fuera de sus permisos.
5. Retira temporalmente una clave en Preview y confirma que la aplicación conserva sus demás funciones y muestra un error claro.

Los modelos, sus endpoints y cuotas son gestionados por sus proveedores y pueden cambiar; revisa la disponibilidad del proyecto al configurar las claves.
