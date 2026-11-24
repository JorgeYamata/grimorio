import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { createCharacter } from "../../db/characterRepository";
import { newCharacterInputSchema, type Edition } from "../../models/character";

const editions: Edition[] = ["2014", "2024"];

export default function NewCharacterPage() {
  const navigate = useNavigate();
  const [edition, setEdition] = useState<Edition>("2024");
  const [name, setName] = useState("");
  const [className, setClassName] = useState("");
  const [subclass, setSubclass] = useState("");
  const [level, setLevel] = useState(1);
  const [species, setSpecies] = useState("");
  const [background, setBackground] = useState("");
  const [alignment, setAlignment] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  async function handleSubmit() {
    const input = {
      edition,
      name,
      classes: [{ name: className, subclass, level }],
      species,
      background,
      alignment,
    };

    const result = newCharacterInputSchema.safeParse(input);
    if (!result.success) {
      setErrors(result.error.issues.map((issue) => issue.message));
      return;
    }

    setSaving(true);
    try {
      const character = await createCharacter(input);
      navigate(`/personaje/${character.id}`);
    } catch (error) {
      setErrors([error instanceof Error ? error.message : "No se pudo guardar el personaje."]);
      setSaving(false);
    }
  }

  return (
    <section className="panel form-panel">
      <h1>Nuevo personaje</h1>

      <form
        className="form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void handleSubmit();
        }}
      >
        <fieldset className="field">
          <legend>Reglas</legend>
          <div className="edition-choice">
            {editions.map((option) => (
              <label key={option} className={`edition-option ${edition === option ? "selected" : ""}`}>
                <input
                  type="radio"
                  name="edition"
                  value={option}
                  checked={edition === option}
                  onChange={() => setEdition(option)}
                />
                Reglas {option}
              </label>
            ))}
          </div>
        </fieldset>

        <label className="field">
          <span>Nombre *</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Elara Vientoalto" autoFocus />
        </label>

        <div className="field-row">
          <label className="field">
            <span>Clase *</span>
            <input value={className} onChange={(e) => setClassName(e.target.value)} placeholder="Ej. Mago" />
          </label>
          <label className="field">
            <span>Subclase</span>
            <input value={subclass} onChange={(e) => setSubclass(e.target.value)} placeholder="Opcional" />
          </label>
          <label className="field">
            <span>Nivel</span>
            <input type="number" min={1} value={level} onChange={(e) => setLevel(Number(e.target.value))} />
          </label>
        </div>

        <label className="field">
          <span>{edition === "2014" ? "Raza" : "Especie"}</span>
          <input value={species} onChange={(e) => setSpecies(e.target.value)} placeholder="Ej. Elfo" />
        </label>

        <label className="field">
          <span>Trasfondo</span>
          <input value={background} onChange={(e) => setBackground(e.target.value)} placeholder="Ej. Sabio" />
        </label>

        <label className="field">
          <span>Alineamiento</span>
          <input value={alignment} onChange={(e) => setAlignment(e.target.value)} placeholder="Ej. Neutral bueno" />
        </label>

        {errors.length > 0 && (
          <ul className="form-errors">
            {errors.map((message, index) => (
              <li key={index}>{message}</li>
            ))}
          </ul>
        )}

        <div className="form-actions">
          <Link to="/" className="button">
            Cancelar
          </Link>
          <button type="submit" className="button button-primary" disabled={saving}>
            {saving ? "Guardando…" : "Crear personaje"}
          </button>
        </div>
      </form>
    </section>
  );
}