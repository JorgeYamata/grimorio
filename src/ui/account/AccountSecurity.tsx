import { useState } from "react";
import { changePassword, deleteAccount, setNewPassword, signInWithGoogle, signOut } from "../../cloud/authApi";
import { finishRecovery, useCloudState } from "../../cloud/cloudSync";
import { listMyTables } from "../../cloud/tablesApi";
import { passwordProblem } from "../../models/password";
import PasswordField from "./PasswordField";

// Corre una acción mostrando "ocupado" y el error que salga.
function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "No se pudo completar.");
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, setError, run };
}

function ErrorText({ children }: { children: string }) {
  return children ? (
    <p className="field-error" role="alert">
      {children}
    </p>
  ) : null;
}

// Después de escribir el código (o de tocar el enlace) para recuperar la contraseña.
export function NewPasswordForm({ email }: { email: string }) {
  const [password, setPassword] = useState("");
  const { busy, error, setError, run } = useAction();
  return (
    <form
      className="form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const problem = passwordProblem(password, email);
        if (problem) return setError(problem);
        void run(async () => {
          await setNewPassword(password);
          finishRecovery();
        });
      }}
    >
      <p>
        Elige tu contraseña nueva para <strong>{email}</strong>. Se cerrará la sesión en tus otros aparatos.
      </p>
      <PasswordField label="Contraseña nueva" kind="new" email={email} value={password} onChange={setPassword} />
      <ErrorText>{error}</ErrorText>
      <div className="form-actions">
        <button type="submit" className="button button-primary" disabled={busy}>
          {busy ? "Guardando…" : "Guardar contraseña"}
        </button>
      </div>
    </form>
  );
}

// Seguridad de la cuenta: cambiar contraseña, cerrar sesión en todos lados y borrar la cuenta.
export default function AccountSecurity({ userId, email }: { userId: string; email: string }) {
  const { hasPassword } = useCloudState();
  return (
    <div className="account-security">
      {hasPassword && <ChangePassword email={email} />}
      <SignOutEverywhere />
      <DeleteAccount userId={userId} email={email} hasPassword={hasPassword} />
    </div>
  );
}

function ChangePassword({ email }: { email: string }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [done, setDone] = useState(false);
  const { busy, error, setError, run } = useAction();
  return (
    <details>
      <summary>Cambiar mi contraseña</summary>
      <form
        className="form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          setDone(false);
          if (!current) return setError("Escribe tu contraseña actual.");
          const problem = passwordProblem(next, email);
          if (problem) return setError(problem);
          void run(async () => {
            await changePassword(email, current, next);
            setCurrent("");
            setNext("");
            setDone(true);
          });
        }}
      >
        <PasswordField label="Contraseña actual" kind="current" value={current} onChange={setCurrent} />
        <PasswordField label="Contraseña nueva" kind="new" email={email} value={next} onChange={setNext} />
        <ErrorText>{error}</ErrorText>
        {done && <p className="level-up-banner">Contraseña cambiada. Se cerró la sesión en tus otros aparatos.</p>}
        <div className="form-actions">
          <button type="submit" className="button button-primary" disabled={busy}>
            {busy ? "Guardando…" : "Cambiar contraseña"}
          </button>
        </div>
      </form>
    </details>
  );
}

function SignOutEverywhere() {
  const { busy, error, run } = useAction();
  return (
    <details>
      <summary>Cerrar sesión en todos mis aparatos</summary>
      <p className="hint">
        Úsalo si perdiste un teléfono o dejaste tu cuenta abierta en otro lado. Tendrás que volver a entrar en cada uno,
        también aquí. Tus personajes de este aparato no se borran.
      </p>
      <ErrorText>{error}</ErrorText>
      <button
        type="button"
        className="button"
        disabled={busy}
        onClick={() => void run(() => signOut({ clearDevice: false, everywhere: true }))}
      >
        Cerrar sesión en todos
      </button>
    </details>
  );
}

const CONFIRM_WORD = "BORRAR";

function DeleteAccount({ userId, email, hasPassword }: { userId: string; email: string; hasPassword: boolean }) {
  const [tables, setTables] = useState<string[] | null>(null); // las mesas donde es DM
  const [password, setPassword] = useState("");
  const [word, setWord] = useState("");
  const { busy, error, setError, run } = useAction();

  function handleDelete() {
    if (word.trim().toUpperCase() !== CONFIRM_WORD) return setError(`Escribe ${CONFIRM_WORD} para confirmar.`);
    if (hasPassword && !password) return setError("Escribe tu contraseña.");
    void run(() => deleteAccount(userId, email, hasPassword ? password : null));
  }

  return (
    <details
      className="danger-zone"
      onToggle={(event) => {
        if (!event.currentTarget.open || tables) return;
        void listMyTables(userId)
          .then(({ asDm }) => setTables(asDm.map((table) => table.name)))
          .catch(() => setTables([]));
      }}
    >
      <summary>Borrar mi cuenta y mis datos</summary>
      <p>
        Se borra <strong>para siempre</strong>, de la nube y de este aparato: tu cuenta, tus personajes y el contenido
        que creaste. Nadie lo puede recuperar, tampoco nosotros.
      </p>
      {tables && tables.length > 0 && (
        <p className="field-error">
          Eres DM de {tables.join(", ")}. {tables.length === 1 ? "Esa mesa" : "Esas mesas"} también se{" "}
          {tables.length === 1 ? "borra" : "borran"} para tus jugadores, con sus mapas. Ellos conservan sus personajes.
        </p>
      )}
      <p className="hint">Si quieres guardar una copia, usa antes “Exportar todo”, más abajo en Ajustes.</p>
      <form
        className="form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          handleDelete();
        }}
      >
        {hasPassword ? (
          <PasswordField label="Tu contraseña" kind="current" value={password} onChange={setPassword} />
        ) : (
          <p className="hint">
            Si entraste hace más de 15 minutos,{" "}
            <button type="button" className="link-button" onClick={() => void run(signInWithGoogle)}>
              vuelve a entrar con Google
            </button>{" "}
            y regresa aquí.
          </p>
        )}
        <label className="field">
          <span>Escribe {CONFIRM_WORD} para confirmar</span>
          <input value={word} autoComplete="off" onChange={(event) => setWord(event.target.value)} />
        </label>
        <ErrorText>{error}</ErrorText>
        <div className="form-actions">
          <button type="submit" className="button button-danger" disabled={busy}>
            {busy ? "Borrando…" : "Borrar mi cuenta"}
          </button>
        </div>
      </form>
    </details>
  );
}
