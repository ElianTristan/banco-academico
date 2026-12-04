# Respaldos y recuperación

## Respaldo de la aplicación

La pantalla **Administración → Respaldos** genera un archivo ZIP con manifiesto y huellas SHA-256. La descarga local no requiere credenciales de Drive. La copia privada en Supabase Storage requiere la variable server-only `SUPABASE_SERVICE_ROLE_KEY` y el bucket privado `institutional-backups` (la migración 0012 lo configura). El archivo contiene datos de usuarios y actividad; limita el acceso al bucket a administradores técnicos.

El inventario está en `src/lib/backup-recovery/database-tables.ts`. Incluye datos relacionales y rutas de objetos de Storage presentes en las tablas; los binarios de Storage no se incorporan al ZIP. Los registros de Auth, las contraseñas y las claves no se exportan. La restauración de la aplicación es un upsert por clave, no elimina filas ausentes. Valida el ZIP y crea un respaldo preventivo antes de restaurar.

Al cerrar un periodo, la ruta programada genera una copia completa en `institutional-backups` con nombre `CierrePeriodo_<id>_<fecha>.zip` y notifica a administración. Requiere `CRON_SECRET`, `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` en Vercel Production; Vercel Cron corre a las 09:00 hora de San Luis Potosí. Revisa el historial de respaldos después del primer cierre.

## Descargar y guardar fuera del proyecto

1. Inicia sesión con una cuenta administradora activa.
2. Abre **Respaldos → Generar respaldo**, selecciona el alcance completo y descarga el `.zip`.
3. Conserva una copia cifrada en un almacenamiento institucional con acceso limitado. Para Google Drive, crea una cuenta de servicio en Google Cloud, habilita Drive API y comparte una carpeta institucional con el correo de la cuenta de servicio. Configura el JSON de credenciales únicamente como secreto server-side si más adelante se integra Drive. La integración Drive no está implementada; sube manualmente el archivo descargado y verifica que el nombre y tamaño coincidan.
4. No envíes archivos de respaldo por correo ni guardes secretos de Google o Supabase en el repositorio.

## Volcado de infraestructura de Supabase

El ZIP de la aplicación no sustituye un dump PostgreSQL. En una máquina de operación confiable, instala Supabase CLI y autentícate con una cuenta autorizada:

```sh
npx supabase login
npx supabase link --project-ref TU_PROJECT_REF
npx supabase db dump --linked --file supabase-production.sql
```

Guarda ese archivo en una ubicación cifrada y de acceso restringido. No lo subas al repositorio. Para restaurar en una base de datos objetivo, revisa primero el dump y la versión del esquema; en una ventana de mantenimiento y tras sacar un respaldo preventivo:

```sh
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase-production.sql
```

No ejecutes el restore contra producción sin validar el destino de `DATABASE_URL`: el dump puede cambiar estructura y datos. `pg_dump`/`pg_restore` también se pueden usar con las credenciales PostgreSQL del proyecto; conserva el archivo y la clave fuera del repositorio.

## Backups automáticos de Supabase y PITR

En Supabase Dashboard abre **Project → Database → Backups** y confirma la retención disponible para el plan actual. Si el proyecto ofrece PITR, actívalo y revisa su ventana de retención y costo antes de depender de él. Los respaldos administrados por Supabase y PITR protegen la infraestructura de base de datos; el ZIP de la app y las copias externas cubren necesidades de descarga y conservación institucional.

Para recuperar infraestructura, crea/restaura una instancia compatible o sigue el flujo de restore del panel de Supabase. Verifica esquema, usuarios de Auth, RLS, Storage y funciones antes de reabrir el acceso. Recuperar solo tablas desde el ZIP no reconstruye Auth, buckets ni los objetos binarios.

## Límites conocidos

- No se implementó integración automática con Google Drive.
- El ZIP de base de datos conserva rutas de Storage, no copia los binarios.
- Usuarios desactivados se conservan. El archivado/restauración lógica de materiales requiere una política operativa adicional; la aplicación no borra datos para cerrar semestres.
- No se ha probado el restore contra una base real en esta rama. Prueba primero en un proyecto de staging con una copia de respaldo.
