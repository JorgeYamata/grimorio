import { useCallback, useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  backgroundsFor,
  classesFor,
  findBackground,
  findClass,
  findSpecies,
  speciesFor,
} from "../../content/characterOptions";
import { createCharacter } from "../../db/characterRepository";
import { newCharacterInputSchema, type Edition } from "../../models/character";
import { startingData } from "../../rules/core/startingCharacter";
import type { AbilityScores } from "../../rules/core/abilityGeneration";
import AbilityGenerator from "../components/AbilityGenerator";
import { abilityLabels, formatModifier, skillLabels } from "../labels";
import { formatSpeed, useDistanceUnits } from "../units";

const CUSTOM = "__custom"; // opción "Otra (escribir)"
const editions: Edition[] = ["2014", "2024"];

export default function NewCharacterPage() {
  const navigate = useNavigate();
  const units = useDistanceUnits();
  const [edition, setEdition] = useState<Edition>("2024");
  const [name, setName] = useState("");
  const [classChoice, setClassChoice] = useState("");
  const [customClass, setCustomClass] = useState("");
  const [speciesChoice, setSpeciesChoice] = useState("");
  const [customSpecies, setCustomSpecies] = useState("");
  const [backgroundChoice, setBackgroundChoice] = useState("");
  const [customBackground, setCustomBackground] = useState("");
  const [alignment, setAlignment] = useState("");
  const [abilityScores, setAbilityScores] = useState<AbilityScores | null>(null);
  const handleScores = useCallback((scores: AbilityScores | null) => setAbilityScores(scores), []);
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  // Al cambiar de edición se borran las elecciones, porque el catálogo es distinto.
  function changeEdition(next: Edition) {
    setEdition(next);
    setClassChoice("");
    setSpeciesChoice("");
    setBackgroundChoice("");
  }

  const classDefinition = classChoice !== CUSTOM ? findClass(edition, classChoice) : undefined;
  const species = speciesChoice !== CUSTOM ? findSpecies(speciesChoice) : undefined;
  const background = backgroundChoice !== CUSTOM ? findBackground(backgroundChoice) : undefined;

  const choices = {
    className: classChoice === CUSTOM ? customClass : "",
    classDefinition,
    speciesName: speciesChoice === CUSTOM ? customSpecies : "",
    species,
    backgroundName: backgroundChoice === CUSTOM ? customBackground : "",
    background,
    abilityScores: abilityScores ?? undefined,
  };
  const preview = startingData(choices);

  async function handleSubmit() {
    if (!abilityScores) {
      setErrors(['Completa las características (o elige "A mano" para dejarlas en 10).']);
      return;
    }
    const extras = startingData(choices);
    const input = {
      edition,
      name,
      classes: extras.classes,
      species: extras.species,
      background: extras.background,
      alignment,
    };

    const result = newCharacterInputSchema.safeParse(input);
    if (!result.success) {
      setErrors(result.error.issues.map((issue) => issue.message));
      return;
    }

    setSaving(true);
    try {
      const character = await createCharacter(input, extras);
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
                  onChange={() => changeEdition(option)}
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

        <label className="field">
          <span>Clase *</span>
          <select value={classChoice} onChange={(e) => setClassChoice(e.target.value)}>
            <option value="">Elige una clase…</option>
            {classesFor(edition).map((definition) => (
              <option key={definition.id} value={definition.id}>
                {definition.name}
              </option>
            ))}
            <option value={CUSTOM}>Otra (escribir)</option>
          </select>
        </label>
        {classChoice === CUSTOM && (
          <label className="field">
            <span>Nombre de la clase</span>
            <input value={customClass} onChange={(e) => setCustomClass(e.target.value)} placeholder="Ej. Artífice" />
          </label>
        )}

        <label className="field">
          <span>{edition === "2014" ? "Raza" : "Especie"}</span>
          <select value={speciesChoice} onChange={(e) => setSpeciesChoice(e.target.value)}>
            <option value="">Sin elegir</option>
            {speciesFor(edition).map((definition) => (
              <option key={definition.id} value={definition.id}>
                {definition.name}
              </option>
            ))}
            <option value={CUSTOM}>Otra (escribir)</option>
          </select>
        </label>
        {speciesChoice === CUSTOM && (
          <label className="field">
            <span>Nombre</span>
            <input value={customSpecies} onChange={(e) => setCustomSpecies(e.target.value)} />
          </label>
        )}

        <label className="field">
          <span>Trasfondo</span>
          <select value={backgroundChoice} onChange={(e) => setBackgroundChoice(e.target.value)}>
            <option value="">Sin elegir</option>
            {backgroundsFor(edition).map((definition) => (
              <option key={definition.id} value={definition.id}>
                {definition.name}
              </option>
            ))}
            <option value={CUSTOM}>Otro (escribir)</option>
          </select>
        </label>
        {backgroundChoice === CUSTOM && (
          <label className="field">
            <span>Nombre del trasfondo</span>
            <input value={customBackground} onChange={(e) => setCustomBackground(e.target.value)} />
          </label>
        )}

        <label className="field">
          <span>Alineamiento</span>
          <input value={alignment} onChange={(e) => setAlignment(e.target.value)} placeholder="Ej. Neutral bueno" />
        </label>

        <AbilityGenerator
          priority={classDefinition?.primaryAbilities.abilities ?? []}
          characterName={name}
          onChange={handleScores}
        />

        {(classDefinition || species || background) && (
          <div className="panel starting-preview">
            <h2>Se aplicará automáticamente</h2>
            <ul>
              {classDefinition && (
                <li>
                  Dado de golpe d{classDefinition.hitDie} · PG iniciales {preview.combat.hpMax} · Salvaciones:{" "}
                  {classDefinition.savingThrows.map((ability) => abilityLabels[ability].short).join(", ")}
                </li>
              )}
              {species && <li>Velocidad {formatSpeed(species.speed, units)}</li>}
              {preview.abilityBonuses.length > 0 && (
                <li>
                  Aumentos:{" "}
                  {preview.abilityBonuses
                    .map((bonus) => `${abilityLabels[bonus.ability].short} ${formatModifier(bonus.value)}`)
                    .join(", ")}
                </li>
              )}
              {species?.note && <li>{species.note}</li>}
              {preview.proficiencies.skills.length > 0 && (
                <li>Habilidades: {preview.proficiencies.skills.map((skill) => skillLabels[skill.id]).join(", ")}</li>
              )}
              {preview.feats.length > 0 && <li>Dote de origen: {preview.feats[0].name}</li>}
              {background && background.abilityOptions.length > 0 && (
                <li>
                  Reparte los aumentos del trasfondo (
                  {background.abilityOptions.map((ability) => abilityLabels[ability].short).join(", ")}) en la pestaña
                  Atributos.
                </li>
              )}
            </ul>
          </div>
        )}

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
