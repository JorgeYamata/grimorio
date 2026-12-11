import { useState } from "react";
import { createCustomSpell, updateCustomSpell } from "../../db/spellRepository";
import type { Edition } from "../../models/character";
import {
  customSpellInputSchema,
  spellClassSchema,
  spellSchoolSchema,
  type Spell,
  type SpellClass,
  type SpellSchool,
} from "../../models/spell";
import SpellEffectFields from "./SpellEffectFields";
import { schoolLabels, spellClassLabels, spellLevelLabel } from "../spellLabels";

type FormState = Omit<Spell, "id">;

interface CustomSpellFormProps {
  spell?: Spell; // si viene, se edita ese hechizo; si no, se crea uno nuevo
  onDone: () => void;
}

const levels = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

function initialState(spell?: Spell): FormState {
  if (spell) {
    return {
      edition: spell.edition,
      source: spell.source,
      name: spell.name,
      level: spell.level,
      school: spell.school,
      castingTime: spell.castingTime,
      range: spell.range,
      components: { ...spell.components },
      duration: spell.duration,
      concentration: spell.concentration,
      ritual: spell.ritual,
      classes: [...spell.classes],
      description: spell.description,
      higherLevels: spell.higherLevels,
      effect: spell.effect ?? null,
    };
  }

  return {
    edition: "2024",
    source: "",
    name: "",
    level: 1,
    school: "evocation",
    castingTime: "1 acción",
    range: "",
    components: { verbal: true, somatic: true, material: false, materialDescription: "" },
    duration: "Instantánea",
    concentration: false,
    ritual: false,
    classes: [],
    description: "",
    higherLevels: "",
    effect: null,
  };
}

export default function CustomSpellForm({ spell, onDone }: CustomSpellFormProps) {
  const [form, setForm] = useState<FormState>(() => initialState(spell));
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const update = (changes: Partial<FormState>) => setForm({ ...form, ...changes });
  const updateComponents = (changes: Partial<FormState["components"]>) =>
    update({ components: { ...form.components, ...changes } });

  function toggleClass(spellClass: SpellClass) {
    update({
      classes: form.classes.includes(spellClass)
        ? form.classes.filter((entry) => entry !== spellClass)
        : [...form.classes, spellClass],
    });
  }

  async function handleSubmit() {
    const result = customSpellInputSchema.safeParse(form);
    if (!result.success) {
      setErrors(result.error.issues.map((issue) => issue.message));
      return;
    }

    setSaving(true);
    try {
      if (spell) await updateCustomSpell(spell.id, form);
      else await createCustomSpell(form);
      onDone();
    } catch (error) {
      setErrors([error instanceof Error ? error.message : "No se pudo guardar el hechizo."]);
      setSaving(false);
    }
  }

  return (
    <form
      className="panel form custom-spell-form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void handleSubmit();
      }}
    >
      <h2>{spell ? "Editar hechizo" : "Nuevo hechizo personalizado"}</h2>

      <label className="field">
        <span>Nombre *</span>
        <input value={form.name} onChange={(event) => update({ name: event.target.value })} autoFocus />
      </label>

      <div className="edit-grid">
        <label className="field">
          <span>Edición</span>
          <select value={form.edition} onChange={(event) => update({ edition: event.target.value as Edition })}>
            <option value="2014">Reglas 2014</option>
            <option value="2024">Reglas 2024</option>
          </select>
        </label>
        <label className="field">
          <span>Nivel</span>
          <select value={form.level} onChange={(event) => update({ level: Number(event.target.value) })}>
            {levels.map((level) => (
              <option key={level} value={level}>
                {spellLevelLabel(level)}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Escuela</span>
          <select value={form.school} onChange={(event) => update({ school: event.target.value as SpellSchool })}>
            {spellSchoolSchema.options.map((school) => (
              <option key={school} value={school}>
                {schoolLabels[school]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Fuente</span>
          <input
            value={form.source}
            placeholder="Personalizado"
            onChange={(event) => update({ source: event.target.value })}
          />
        </label>
      </div>

      <div className="edit-grid">
        <label className="field">
          <span>Tiempo de lanzamiento *</span>
          <input value={form.castingTime} onChange={(event) => update({ castingTime: event.target.value })} />
        </label>
        <label className="field">
          <span>Alcance *</span>
          <input
            value={form.range}
            placeholder="Ej. 18 m o 60 pies, Toque, Lanzador"
            onChange={(event) => update({ range: event.target.value })}
          />
        </label>
        <label className="field">
          <span>Duración *</span>
          <input value={form.duration} onChange={(event) => update({ duration: event.target.value })} />
        </label>
      </div>

      <fieldset className="field">
        <legend>Componentes</legend>
        <div className="checkbox-row">
          <label className="checkbox">
            <input
              type="checkbox"
              checked={form.components.verbal}
              onChange={(event) => updateComponents({ verbal: event.target.checked })}
            />
            Verbal (V)
          </label>
          <label className="checkbox">
            <input
              type="checkbox"
              checked={form.components.somatic}
              onChange={(event) => updateComponents({ somatic: event.target.checked })}
            />
            Somático (S)
          </label>
          <label className="checkbox">
            <input
              type="checkbox"
              checked={form.components.material}
              onChange={(event) => updateComponents({ material: event.target.checked })}
            />
            Material (M)
          </label>
        </div>
      </fieldset>

      {form.components.material && (
        <label className="field">
          <span>Componente material</span>
          <input
            value={form.components.materialDescription}
            placeholder="Ej. una pluma de búho"
            onChange={(event) => updateComponents({ materialDescription: event.target.value })}
          />
        </label>
      )}

      <div className="checkbox-row">
        <label className="checkbox">
          <input
            type="checkbox"
            checked={form.concentration}
            onChange={(event) => update({ concentration: event.target.checked })}
          />
          Requiere concentración
        </label>
        <label className="checkbox">
          <input type="checkbox" checked={form.ritual} onChange={(event) => update({ ritual: event.target.checked })} />
          Ritual
        </label>
      </div>

      <fieldset className="field">
        <legend>Clases que lo pueden aprender</legend>
        <div className="chip-list">
          {spellClassSchema.options.map((spellClass) => (
            <button
              key={spellClass}
              type="button"
              className={`chip ${form.classes.includes(spellClass) ? "active" : ""}`}
              aria-pressed={form.classes.includes(spellClass)}
              onClick={() => toggleClass(spellClass)}
            >
              {spellClassLabels[spellClass]}
            </button>
          ))}
        </div>
      </fieldset>

      <label className="field">
        <span>Descripción</span>
        <textarea rows={5} value={form.description} onChange={(event) => update({ description: event.target.value })} />
      </label>

      <label className="field">
        <span>A niveles superiores</span>
        <textarea
          rows={2}
          value={form.higherLevels}
          onChange={(event) => update({ higherLevels: event.target.value })}
        />
      </label>

      <SpellEffectFields level={form.level} effect={form.effect} onChange={(effect) => update({ effect })} />

      {errors.length > 0 && (
        <ul className="form-errors">
          {errors.map((message, index) => (
            <li key={index}>{message}</li>
          ))}
        </ul>
      )}

      <div className="form-actions">
        <button type="button" className="button" onClick={onDone}>
          Cancelar
        </button>
        <button type="submit" className="button button-primary" disabled={saving}>
          {saving ? "Guardando…" : spell ? "Guardar cambios" : "Crear hechizo"}
        </button>
      </div>
    </form>
  );
}
