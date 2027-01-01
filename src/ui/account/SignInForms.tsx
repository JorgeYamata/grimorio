import { useEffect, useState } from "react";
import { Link } from "react-router";
import {
  AuthFailure,
  confirmPasswordReset,
  confirmSignUp,
  googleEnabled,
  requestPasswordReset,
  resendSignUpCode,
  signIn,
  signInWithGoogle,
  signUp,
} from "../../cloud/authApi";
import { startRecovery, useCloudState } from "../../cloud/cloudSync";
import { passwordProblem } from "../../models/password";
import CodeForm from "./CodeForm";
import PasswordField from "./PasswordField";

type Step = "signIn" | "signUp" | "confirm" | "forgot" | "resetCode";

// Sin sesión: entrar, crear cuenta o recuperar la contraseña.
export default function SignInForms() {
  const [step, setStep] = useState<Step>("signIn");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const google = useGoogleEnabled();
  const { authNotice } = useCloudState(); // si algo falló al volver de Google o del correo

  function go(next: Step) {
    setStep(next);
    setError("");
    setPassword("");
  }

  async function run(action: () => Promise<void>) {
    setError("");
    setBusy(true);
    try {
      await action();
    } catch (runError) {
      setError(runError instanceof Error ? runError.message : "No se pudo continuar.");
    } finally {
      setBusy(false);
    }
  }

  if (step === "confirm") {
    return (
      <CodeForm
        email={email}
        intro="Te mandamos un código para confirmar tu cuenta a"
        submitLabel="Confirmar y entrar"
        onSubmit={(code) => confirmSignUp(email, code)}
        onResend={() => resendSignUpCode(email)}
        onBack={() => go("signIn")}
      />
    );
  }
  if (step === "resetCode") {
    return (
      <CodeForm
        email={email}
        intro="Si hay una cuenta con ese correo, mandamos un código a"
        submitLabel="Continuar"
        onSubmit={async (code) => {
          await confirmPasswordReset(email, code);
          startRecovery();
        }}
        onResend={() => requestPasswordReset(email)}
        onBack={() => go("signIn")}
      />
    );
  }

  const validEmail = /^\S+@\S+\.\S+$/.test(email.trim());

  function handleSubmit() {
    if (!validEmail) return setError("Escribe tu correo completo.");
    if (step === "forgot") {
      return void run(async () => {
        await requestPasswordReset(email);
        go("resetCode");
      });
    }
    if (step === "signUp") {
      const problem = passwordProblem(password, email);
      if (problem) return setError(problem);
      return void run(async () => {
        if ((await signUp(email, password)) === "confirmEmail") go("confirm");
      });
    }
    if (!password) return setError("Escribe tu contraseña.");
    void run(async () => {
      try {
        await signIn(email, password);
      } catch (signInError) {
        // La cuenta existe pero falta confirmar el correo: se manda un código nuevo.
        if (!(signInError instanceof AuthFailure) || signInError.code !== "email_not_confirmed") throw signInError;
        await resendSignUpCode(email);
        go("confirm");
      }
    });
  }

  return (
    <form
      className="form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        handleSubmit();
      }}
    >
      {authNotice && !error && (
        <p className="level-up-banner" role="status">
          {authNotice}
        </p>
      )}
      <p className="hint">
        {step === "forgot"
          ? "Escribe el correo de tu cuenta y te mandamos un código para elegir otra contraseña."
          : "Con una cuenta (es gratis), tus personajes se respaldan en la nube, los ves en todos tus aparatos y puedes unirte a mesas. Sin cuenta también puedes usar Grimorio: se guardan solo aquí."}
      </p>

      {google && step !== "forgot" && (
        <>
          <button
            type="button"
            className="button google-button"
            disabled={busy}
            onClick={() => void run(signInWithGoogle)}
          >
            Continuar con Google
          </button>
          <p className="form-divider">o con tu correo</p>
        </>
      )}

      <label className="field">
        <span>Correo</span>
        <input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} />
      </label>
      {step !== "forgot" && (
        <PasswordField
          label="Contraseña"
          kind={step === "signUp" ? "new" : "current"}
          email={email}
          value={password}
          onChange={setPassword}
        />
      )}

      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}

      {step === "signUp" && (
        <p className="hint">
          Al crear tu cuenta aceptas el <Link to="/privacidad">aviso de privacidad</Link>.
        </p>
      )}

      <div className="form-actions">
        <button type="button" className="button" onClick={() => go(step === "signIn" ? "signUp" : "signIn")}>
          {step === "signIn" ? "Crear una cuenta" : step === "signUp" ? "Ya tengo cuenta" : "Regresar"}
        </button>
        <button type="submit" className="button button-primary" disabled={busy}>
          {busy
            ? "Un momento…"
            : step === "signIn"
              ? "Iniciar sesión"
              : step === "signUp"
                ? "Crear cuenta"
                : "Mandar código"}
        </button>
      </div>
      {step === "signIn" && (
        <button type="button" className="link-button" onClick={() => go("forgot")}>
          Olvidé mi contraseña
        </button>
      )}
    </form>
  );
}

function useGoogleEnabled(): boolean {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    let alive = true;
    void googleEnabled().then((value) => {
      if (alive) setEnabled(value);
    });
    return () => {
      alive = false;
    };
  }, []);
  return enabled;
}
