import { useEffect, useState } from "react";
import { cleanEmailCode } from "../../models/password";

interface CodeFormProps {
  email: string;
  intro: string;
  submitLabel: string;
  onSubmit: (code: string) => Promise<void>;
  onResend: () => Promise<void>;
  onBack: () => void;
}

const RESEND_SECONDS = 60; // Supabase tampoco deja pedir otro correo antes

// Escribir el código que llegó por correo.
export default function CodeForm({ email, intro, submitLabel, onSubmit, onResend, onBack }: CodeFormProps) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(RESEND_SECONDS);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = window.setTimeout(() => setWait(wait - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [wait]);

  async function run(action: () => Promise<void>, done = "") {
    setError("");
    setInfo("");
    setBusy(true);
    try {
      await action();
      setInfo(done);
    } catch (runError) {
      setError(runError instanceof Error ? runError.message : "No se pudo continuar.");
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
        if (code.length < 6) return setError("Escribe el código completo que llegó a tu correo.");
        void run(() => onSubmit(code));
      }}
    >
      <p>
        {intro} <strong>{email}</strong>
      </p>
      <label className="field">
        <span>Código del correo</span>
        <input
          className="code-input"
          inputMode="numeric"
          autoComplete="one-time-code"
          value={code}
          onChange={(event) => setCode(cleanEmailCode(event.target.value))}
        />
      </label>
      <p className="hint">
        Puede tardar un par de minutos. Si no lo ves, revisa el correo no deseado. Si el correo trae un enlace en vez de
        un código, ábrelo en este mismo aparato.
      </p>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      {info && <p className="level-up-banner">{info}</p>}
      <div className="form-actions">
        <button type="button" className="button" onClick={onBack} disabled={busy}>
          Regresar
        </button>
        <button
          type="button"
          className="button"
          disabled={busy || wait > 0}
          onClick={() =>
            void run(async () => {
              await onResend();
              setWait(RESEND_SECONDS);
            }, "Listo, te mandamos otro código.")
          }
        >
          {wait > 0 ? `Mandar otro (${wait} s)` : "Mandar otro"}
        </button>
        <button type="submit" className="button button-primary" disabled={busy}>
          {busy ? "Un momento…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
