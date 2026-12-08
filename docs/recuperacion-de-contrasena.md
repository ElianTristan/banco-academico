# Recuperación de contraseña

## Supabase Auth

En **Authentication → URL Configuration** configura:

- **Site URL:** `https://banco-academico1.vercel.app`
- **Redirect URLs:** `https://banco-academico1.vercel.app/auth/confirm` y la URL local `http://localhost:3000/auth/confirm` para desarrollo. Añade por separado cada dominio de preview de Vercel que vayas a probar.

En **Authentication → Email Templates → Reset Password**, usa un enlace que mande el token hash a la pantalla de confirmación. Esta página no verifica el token al abrirse; la persona confirma con el botón y el servidor ejecuta `verifyOtp` con el tipo `recovery`.

```html
<h2>Restablecer contraseña</h2>
<p>Solicitaste cambiar la contraseña de tu cuenta de Banco Académico.</p>
<p><a href="{{ .RedirectTo }}&amp;token_hash={{ .TokenHash }}&amp;type=recovery">Continuar con el cambio de contraseña</a></p>
<p>Si no lo solicitaste, ignora este correo.</p>
```

`NEXT_PUBLIC_SITE_URL` debe apuntar al dominio activo; en producción usa la URL pública de arriba. Tras confirmar, `/recuperar/nueva` requiere contraseña y confirmación, aplica las reglas mostradas en pantalla y actualiza la cuenta con `updateUser`.

## Correo de producción

El SMTP predeterminado de Supabase sirve para pruebas: actualmente limita el envío a 2 correos por hora y solo envía a direcciones autorizadas del equipo de la organización. Para cuentas reales del alumnado y docentes hay que configurar un SMTP propio en **Authentication → SMTP Settings** y revisar **Authentication → Rate Limits**. Guarda el host, puerto, usuario y contraseña SMTP únicamente en la configuración de Supabase Auth.

## Cuentas creadas por administración

Configura `INSTITUTIONAL_TEMPORARY_PASSWORD` como variable de entorno **server-only** en Vercel (Production, Preview y Development según corresponda). La aplicación la usa al crear cuentas administradas; exige cambio en el primer ingreso y no muestra el valor en la interfaz. No uses un prefijo `NEXT_PUBLIC_`.

La página de confirmación acepta tanto el token OTP de la plantilla anterior como el código PKCE de la plantilla estándar. En ambos casos valida el enlace al pulsar Continuar. No se ejecutaron cambios de plantilla ni de URLs permitidas en Supabase.
