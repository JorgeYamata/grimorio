import { Link } from "react-router";
import { PRIVACY_CONTACT, PRIVACY_UPDATED, privacyIsComplete } from "../../content/legal";

// Aviso de privacidad integral. Si cambia qué se guarda o con quién se comparte, hay que actualizarlo.
export default function PrivacyPage() {
  const { responsible, address, email } = PRIVACY_CONTACT;
  return (
    <section className="legal-page">
      <h1>Aviso de privacidad</h1>
      {!privacyIsComplete && (
        <p className="level-up-banner">
          Borrador: faltan los datos del responsable. Grimorio está en pruebas entre amigos y este aviso se completará
          antes de abrirse al público.
        </p>
      )}
      <p className="muted">Última actualización: {PRIVACY_UPDATED}.</p>

      <div className="panel">
        <h2>En pocas palabras</h2>
        <ul>
          <li>Puedes usar Grimorio sin cuenta: tus personajes se guardan solo en tu aparato.</li>
          <li>Con cuenta guardamos tu correo y lo que creas en la app, para respaldarlo y para jugar en mesas.</li>
          <li>No hay anuncios, no vendemos tus datos y no seguimos lo que haces en otros sitios.</li>
          <li>
            Puedes borrar tu cuenta y todos tus datos tú mismo, desde <Link to="/ajustes">Ajustes</Link>.
          </li>
        </ul>
      </div>

      <div className="panel">
        <h2>Quién es responsable de tus datos</h2>
        <p>
          {responsible || "[Nombre del responsable: pendiente]"}, con domicilio en {address || "[domicilio: pendiente]"}
          . Contacto: {email || "[correo: pendiente]"}.
        </p>

        <h2>Qué datos guardamos</h2>
        <ul>
          <li>
            <strong>De tu cuenta:</strong> tu correo y tu contraseña, que se guarda cifrada (nadie puede leerla). Si
            entras con Google, recibimos tu correo, tu nombre y el enlace a tu foto; nunca tu contraseña de Google.
          </li>
          <li>
            <strong>De tus partidas:</strong> personajes (con su retrato, si le pones uno), contenido que creas, mesas,
            el nombre que usas en ellas, tiradas, combates y mapas que subes.
          </li>
          <li>
            <strong>Técnicos:</strong> nuestros proveedores registran datos como la dirección IP y la hora de conexión
            para que el servicio funcione y para detectar abusos.
          </li>
        </ul>
        <p>No pedimos datos sensibles (salud, creencias, finanzas). No los escribas en notas ni en mesas.</p>

        <h2>Para qué los usamos</h2>
        <ul>
          <li>Identificarte, respaldar tus personajes y mostrarlos en tus aparatos.</li>
          <li>Que funcionen las mesas: invitaciones, combate, tiradas y mapas.</li>
          <li>Mandarte los correos de tu cuenta: confirmarla o recuperar tu contraseña.</li>
          <li>Cuidar la seguridad del servicio.</li>
        </ul>
        <p>Todos estos usos son necesarios para el servicio. No usamos tus datos para publicidad.</p>

        <h2>Quién puede ver tus datos</h2>
        <ul>
          <li>
            <strong>Tu DM</strong> ve completo el personaje que ligas a su mesa (no los demás), y tus salvaciones y
            daño.
          </li>
          <li>
            <strong>Los jugadores de tu mesa</strong> ven tu nombre en la mesa, tus tiradas, tu lugar en la iniciativa y
            tu ficha en el mapa.
          </li>
          <li>
            <strong>Proveedores que guardan los datos por encargo nuestro:</strong> Supabase (cuentas, base de datos e
            imágenes), GitHub (publica la página) y el servicio que envía los correos. Sus servidores pueden estar fuera
            de México.
          </li>
          <li>
            <strong>Google</strong>, solo si eliges entrar con Google.
          </li>
        </ul>
        <p>No transferimos tus datos a nadie más, salvo que una autoridad lo exija conforme a la ley.</p>

        <h2>Tus derechos</h2>
        <p>
          Puedes acceder a tus datos, corregirlos, cancelarlos u oponerte a su uso (derechos ARCO), y retirar tu
          consentimiento:
        </p>
        <ul>
          <li>
            <strong>Verlos o llevártelos:</strong> Ajustes → Copias de seguridad → Exportar todo.
          </li>
          <li>
            <strong>Corregirlos:</strong> en cada hoja o mesa.
          </li>
          <li>
            <strong>Borrarlos:</strong> Ajustes → Cuenta y nube → Borrar mi cuenta y mis datos. Es inmediato y
            definitivo.
          </li>
          <li>
            <strong>Cualquier otra solicitud:</strong> escribe a {email || "[correo: pendiente]"} desde el correo de tu
            cuenta y explica qué necesitas. Te respondemos en un máximo de 20 días hábiles.
          </li>
        </ul>
        <p>
          Si crees que no se respetó tu derecho, puedes acudir a la Secretaría Anticorrupción y Buen Gobierno, la
          autoridad de protección de datos personales en México.
        </p>

        <h2>Cuánto tiempo los guardamos</h2>
        <p>
          Mientras tengas tu cuenta. Al borrarla se elimina todo de la base de datos; los registros técnicos de los
          proveedores se borran solos según sus plazos.
        </p>

        <h2>En tu aparato</h2>
        <p>
          Grimorio guarda en tu navegador tus personajes, tu sesión y tus preferencias, para funcionar sin internet. No
          usamos cookies de publicidad ni de seguimiento.
        </p>

        <h2>Menores de edad</h2>
        <p>Si tienes menos de 18 años, crea tu cuenta con el permiso de tu mamá, tu papá o tu tutor.</p>

        <h2>Cambios</h2>
        <p>Si este aviso cambia, publicaremos aquí la nueva versión con su fecha.</p>
      </div>
    </section>
  );
}
