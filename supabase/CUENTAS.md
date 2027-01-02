# Configurar las cuentas de Grimorio en Supabase

Se hace una sola vez, en el panel de Supabase. **El orden importa:** primero el envío de correos y al final
"Confirm email"; al revés, nadie podría crear una cuenta. Los nombres de los menús pueden cambiar un poco.

**Nunca** pongas en el código ni compartas: la contraseña de la base de datos, la clave secreta de Supabase,
la contraseña de aplicación del correo ni el "Client secret" de Google. Solo se escriben en el panel de Supabase.

## 1. Base de datos

Primero corre `revisar.sql`: no cambia nada y te dice qué archivos faltan. Corre los que salgan, en ese orden.

SQL Editor → New query → pega `seguridad.sql` completo → Run. Va al final, después de todos los demás.
Si algún día vuelves a correr `mapas.sql`, corre `seguridad.sql` otra vez.

## 2. Direcciones permitidas

Authentication → URL Configuration:

- **Site URL:** `https://jorgeyamata.github.io/grimorio/`
- **Redirect URLs:** agrega `https://jorgeyamata.github.io/grimorio/` y `http://localhost:5173/`
  (o la dirección que te muestre `npm run dev`).

## 3. Envío de correos (SMTP)

El correo que trae Supabase es solo para pruebas: manda 2 por hora y únicamente a los miembros de tu equipo.
Para empezar entre amigos alcanza con una cuenta de Gmail hecha solo para Grimorio:

1. Crea la cuenta de Gmail y actívale la verificación en dos pasos.
2. En la cuenta de Google → Seguridad → Contraseñas de aplicaciones, crea una para "Grimorio".
3. En Supabase → Authentication → Emails → SMTP Settings, activa "Custom SMTP":
   - Sender email: ese Gmail · Sender name: `Grimorio`
   - Host: `smtp.gmail.com` · Port: `465`
   - Username: ese Gmail · Password: la contraseña de aplicación (no la normal)

Para el lanzamiento público conviene un dominio propio con un servicio de correo (Brevo, Resend…): llega mejor y
aguanta más correos.

## 4. Plantillas de los correos (código en español)

Authentication → Emails → Templates. Los correos llevan solo el código, sin enlace: algunos programas de correo
"visitan" los enlaces para revisarlos y los gastan antes que tú.

**Confirm sign up** — Asunto: `Tu código para Grimorio`

```html
<h2>Bienvenido a Grimorio</h2>
<p>Escribe este código en la app para confirmar tu cuenta:</p>
<p style="font-size:28px;letter-spacing:6px"><strong>{{ .Token }}</strong></p>
<p>Si no creaste una cuenta, ignora este correo.</p>
```

**Reset password** — Asunto: `Recupera tu contraseña de Grimorio`

```html
<h2>Recupera tu contraseña</h2>
<p>Escribe este código en la app para elegir una contraseña nueva:</p>
<p style="font-size:28px;letter-spacing:6px"><strong>{{ .Token }}</strong></p>
<p>Si no lo pediste, ignora este correo: tu contraseña no cambia. No le des este código a nadie.</p>
```

## 5. Contraseñas y confirmación

Authentication → Sign In / Providers → Email:

- **Minimum password length:** 8
- **Password requirements:** letras y números ("Letters and digits")
- **Confirm email:** encendido (**solo después de probar que el paso 3 manda correos**)

Las cuentas que ya existen siguen entrando igual.

## 6. Entrar con Google (opcional)

El botón "Continuar con Google" aparece solo en la app cuando esto queda listo.

1. En <https://console.cloud.google.com> crea un proyecto "Grimorio" y configura la pantalla de consentimiento
   (usuarios externos).
2. Credenciales → Crear → ID de cliente de OAuth → Aplicación web. En "URI de redireccionamiento autorizados" pega la
   "Callback URL" que muestra Supabase en Authentication → Sign In / Providers → Google.
3. Copia el Client ID y el Client secret a esa misma pantalla de Supabase y enciende Google.

## 7. Comprobar

Con una cuenta de prueba (no la tuya): crear cuenta → código → entrar → cerrar sesión → "Olvidé mi contraseña" →
código → contraseña nueva → Ajustes → "Borrar mi cuenta y mis datos".
