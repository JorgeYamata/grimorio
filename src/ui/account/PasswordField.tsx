import { useId, useState } from "react";
import { checkPassword } from "../../models/password";

interface PasswordFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  // "new": muestra lo que debe cumplir mientras se escribe.
  kind: "current" | "new";
  email?: string;
}

// Campo de contraseña con botón para verla (en el teléfono es fácil equivocarse).
export default function PasswordField({ label, value, onChange, kind, email }: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <div className="password-row">
        <input
          id={id}
          type={visible ? "text" : "password"}
          autoComplete={kind === "current" ? "current-password" : "new-password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-describedby={kind === "new" ? `${id}-rules` : undefined}
        />
        <button type="button" className="button small" aria-pressed={visible} onClick={() => setVisible(!visible)}>
          {visible ? "Ocultar" : "Ver"}
        </button>
      </div>
      {kind === "new" && (
        <ul id={`${id}-rules`} className="password-rules">
          {checkPassword(value, email).map((check) => (
            <li key={check.id} className={check.ok ? "is-ok" : ""}>
              <span aria-hidden="true">{check.ok ? "✓" : "○"}</span> {check.label}
              <span className="visually-hidden">{check.ok ? " (listo)" : " (falta)"}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
