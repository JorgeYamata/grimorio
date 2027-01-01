import { useState } from "react";
import { Link } from "react-router";
import { signOut } from "../../cloud/authApi";
import { replaceLocalWithCloud, syncNow, useCloudState, type CloudStatus } from "../../cloud/cloudSync";
import AccountSecurity, { NewPasswordForm } from "../account/AccountSecurity";
import SignInForms from "../account/SignInForms";

const statusText: Record<CloudStatus, string> = {
  disabled: "",
  signedOut: "",
  idle: "Sincronizado",
  syncing: "Sincronizando…",
  offline: "Sin conexión: se sincronizará cuando vuelva internet",
  error: "Error al sincronizar",
  otherAccount: "Datos de otra cuenta",
};

export default function AccountPanel() {
  const cloud = useCloudState();

  if (cloud.status === "disabled") {
    return (
      <div className="panel">
        <h2>Cuenta y nube</h2>
        <p className="hint">
          La nube no está configurada en esta versión. Todo funciona igual; tus personajes se guardan solo en este
          dispositivo.
        </p>
      </div>
    );
  }

  return (
    <div className="panel">
      <h2>Cuenta y nube</h2>
      {!cloud.userId ? (
        <SignInForms />
      ) : cloud.recovering ? (
        <NewPasswordForm email={cloud.email ?? ""} />
      ) : (
        <SignedIn />
      )}
      <p className="hint">
        <Link to="/privacidad">Aviso de privacidad</Link>: qué guardamos y cómo borrarlo.
      </p>
    </div>
  );
}

function SignedIn() {
  const cloud = useCloudState();
  const [busy, setBusy] = useState(false);

  async function handleSignOut() {
    const clearDevice = window.confirm(
      "¿Borrar también los personajes de este dispositivo?\n\nAceptar: se borran de aquí (siguen en la nube).\nCancelar: se quedan aquí.",
    );
    setBusy(true);
    await signOut({ clearDevice });
    setBusy(false);
  }

  async function handleReplace() {
    const confirmed = window.confirm(
      'Se borrarán los personajes de este dispositivo y se descargarán los de tu cuenta. Si quieres conservarlos, primero usa "Exportar todo". ¿Continuar?',
    );
    if (!confirmed) return;
    setBusy(true);
    await replaceLocalWithCloud();
    setBusy(false);
  }

  return (
    <>
      <p>
        Sesión iniciada como <strong>{cloud.email}</strong>
      </p>

      {cloud.status === "otherAccount" ? (
        <div className="form-errors">
          <p>Este dispositivo tiene personajes de otra cuenta. Para no mezclarlos, no se sincronizó nada.</p>
          <div className="backup-actions">
            <button type="button" className="button button-danger" disabled={busy} onClick={() => void handleReplace()}>
              Borrar los de aquí y descargar los de mi cuenta
            </button>
          </div>
        </div>
      ) : (
        <p className={`sync-status sync-${cloud.status}`}>
          {statusText[cloud.status]}
          {cloud.lastSync && cloud.status !== "syncing" && (
            <span className="muted"> · última vez {new Date(cloud.lastSync).toLocaleString("es-MX")}</span>
          )}
        </p>
      )}

      {cloud.message && <p className="field-error">{cloud.message}</p>}

      <div className="backup-actions">
        <button
          type="button"
          className="button"
          disabled={busy || cloud.status === "syncing" || cloud.status === "otherAccount"}
          onClick={() => void syncNow()}
        >
          Sincronizar ahora
        </button>
        <button type="button" className="button" disabled={busy} onClick={() => void handleSignOut()}>
          Cerrar sesión
        </button>
      </div>

      <p className="hint">
        Tus personajes y hechizos personalizados se respaldan en la nube y aparecen en todos los dispositivos donde
        inicies sesión. Sin internet todo sigue funcionando; se sincroniza cuando vuelve la conexión.
      </p>

      {cloud.userId && <AccountSecurity userId={cloud.userId} email={cloud.email ?? ""} />}
    </>
  );
}
