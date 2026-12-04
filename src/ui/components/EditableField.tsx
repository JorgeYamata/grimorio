import { useState } from "react";
import { ZodError } from "zod";

type FieldKind = "text" | "number" | "textarea";

interface EditableFieldProps {
  label: string;
  value: string | number;
  onSave: (value: string) => Promise<unknown>;
  kind?: FieldKind;
  placeholder?: string;
  min?: number;
  max?: number;
  step?: number; // para números con decimales, p. ej. 0.1
  disabled?: boolean;
}

function errorMessage(error: unknown): string {
  if (error instanceof ZodError) {
    return error.issues.map((issue) => issue.message).join(" · ");
  }
  if (error instanceof Error) {
    return error.message;
  }
  return "No se pudo guardar.";
}

// La "key" reinicia el campo cuando cambia el valor guardado en la base de datos.
export default function EditableField(props: EditableFieldProps) {
  return <EditableFieldInner key={String(props.value)} {...props} />;
}

function EditableFieldInner({ label, value, onSave, kind = "text", placeholder, min, max, step, disabled }: EditableFieldProps) {
  const [draft, setDraft] = useState(String(value));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function commit() {
    if (draft === String(value)) return;

    if (kind === "number" && (draft.trim() === "" || Number.isNaN(Number(draft)))) {
      setError("Escribe un número.");
      return;
    }

    setSaving(true);
    try {
      await onSave(draft);
      setError("");
    } catch (saveError) {
      setError(errorMessage(saveError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <label className="field">
      <span>{label}</span>
      {kind === "textarea" ? (
        <textarea
          value={draft}
          placeholder={placeholder}
          rows={5}
          disabled={disabled}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={() => void commit()}
        />
      ) : (
        <input
          type={kind === "number" ? "number" : "text"}
          value={draft}
          placeholder={placeholder}
          min={min}
          max={max}
          step={step}
          disabled={disabled}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={() => void commit()}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
          }}
        />
      )}
      {saving && <small className="muted">Guardando…</small>}
      {error && <small className="field-error">{error}</small>}
    </label>
  );
}