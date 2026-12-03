import { useState } from "react";
import {
  replaceLocalWithCloud,
  signIn,
  signOut,
  signUp,
  syncNow,
  useCloudState,
  type CloudStatus,
} from "../../cloud/cloudSync";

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
      {cloud.userId ? <SignedIn /> : <SignInForm />}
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
    await signOut(clearDevice);
    setBusy(false);
  }

  async function handleReplace() {
    const confirmed = window.confirm(
      "Se borrarán los personajes de este dispositivo y se descargarán los de tu cuenta. Si quieres conservarlos, primero usa \"Exportar todo\". ¿Continuar?",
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
          <p>
            Este dispositivo tiene personajes de otra cuenta. Para no mezclarlos, no se sincronizó nada.
          </p>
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
    </>
  );
}

function SignInForm() {
  const [mode, setMode] = useState<"signIn" | "signUp">("signIn");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit() {
    setError("");
    setInfo("");
    if (!email.includes("@")) return setError("Escribe tu correo.");
    if (password.length < 6) return setError("La contraseña debe tener al menos 6 caracteres.");

    setBusy(true);
    try {
      if (mode === "signIn") {
        await signIn(email, password);
      } else {
        const outcome = await signUp(email, password);
        if (outcome === "confirmEmail") {
          setInfo("Te enviamos un correo para confirmar tu cuenta. Confírmala y luego inicia sesión aquí.");
          setMode("signIn");
        }
      }
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "No se pudo continuar.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void handleSubmit();
      }}
    >
      <p className="hint">
        Opcional. Con una cuenta, tus personajes se respaldan en la nube y los ves en tu teléfono y tu computadora.
        Más adelante, la cuenta servirá para unirte a mesas con tu DM.
      </p>
      <label className="field">
        <span>Correo</span>
        <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <label className="field">
        <span>Contraseña</span>
        <input
          type="password"
          autoComplete={mode === "signIn" ? "current-password" : "new-password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>

      {error && <p className="field-error">{error}</p>}
      {info && <p className="level-up-banner">{info}</p>}

      <div className="form-actions">
        <button
          type="button"
          className="button"
          onClick={() => {
            setMode(mode === "signIn" ? "signUp" : "signIn");
            setError("");
          }}
        >
          {mode === "signIn" ? "No tengo cuenta" : "Ya tengo cuenta"}
        </button>
        <button type="submit" className="button button-primary" disabled={busy}>
          {busy ? "Un momento…" : mode === "signIn" ? "Iniciar sesión" : "Crear cuenta"}
        </button>
      </div>
    </form>
  );
}
