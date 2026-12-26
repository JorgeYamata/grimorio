import { useState } from "react";
import { classesFor, findClass } from "../../content/characterOptions";
import { saveOwnSubclass, type SubclassDraft } from "../../db/subclassRepository";
import type { Edition } from "../../models/character";
import {
  type CustomSubclass,
  type CustomSubclassFeature,
  type SubclassEffect,
  type SubclassEffectKind,
} from "../../models/subclass";
import RulesText from "../components/RulesText";
import { draftErrors, emptyFeature, subclassLevels } from "./subclassDraft";
import EffectFields from "./EffectFields";
import { describeSubclassEffect, effectKindLabels, newEffect } from "./subclassEffects";

interface SubclassWizardProps {
  subclass?: CustomSubclass; // al editar
  onDone: (saved: CustomSubclass | null) => void;
}

const STEPS = ["Datos básicos", "Rasgos por nivel", "Qué hace cada rasgo", "Vista previa"] as const;
const LEVELS = Array.from({ length: 20 }, (_, index) => index + 1);

// Asistente paso a paso para crear (o editar) una subclase con efectos que la hoja sabe calcular.
export default function SubclassWizard({ subclass, onDone }: SubclassWizardProps) {
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<SubclassDraft>(
    subclass
      ? {
          edition: subclass.edition,
          classId: subclass.classId,
          name: subclass.name,
          intro: subclass.intro,
          features: subclass.features,
        }
      : { edition: "2024", classId: "barbarian", name: "", intro: "", features: [] },
  );
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const update = (changes: Partial<SubclassDraft>) => setDraft((current) => ({ ...current, ...changes }));
  const setFeature = (index: number, changes: Partial<CustomSubclassFeature>) =>
    setDraft((current) => ({
      ...current,
      features: current.features.map((feature, i) => (i === index ? { ...feature, ...changes } : feature)),
    }));
  const levels = subclassLevels(draft.classId, draft.edition);
  const className = findClass(draft.edition, draft.classId)?.name ?? "";

  // Antes de avanzar se revisa solo lo de este paso.
  function next() {
    const problems: string[] = [];
    if (step === 0 && draft.name.trim() === "") problems.push("Escribe el nombre de la subclase.");
    if (step === 1) {
      if (draft.features.length === 0) problems.push("Agrega al menos un rasgo.");
      draft.features.forEach((feature, index) => {
        if (feature.name.trim() === "")
          problems.push(`El rasgo ${index + 1} (nivel ${feature.level}) no tiene nombre.`);
      });
    }
    if (step === 2) problems.push(...draftErrors(draft));
    setErrors(problems);
    if (problems.length > 0) return;
    if (step === 0 && draft.features.length === 0) {
      // Para empezar, un rasgo vacío en cada nivel en que la clase gana rasgos de subclase.
      update({ features: levels.map(emptyFeature) });
    }
    if (step === 1) update({ features: [...draft.features].sort((a, b) => a.level - b.level) });
    setStep(step + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function back() {
    setErrors([]);
    setStep(step - 1);
  }

  async function save() {
    const problems = draftErrors(draft);
    setErrors(problems);
    if (problems.length > 0) return;
    setSaving(true);
    try {
      onDone(await saveOwnSubclass(draft, subclass?.id));
    } catch (error) {
      setErrors([error instanceof Error ? error.message : "No se pudo guardar."]);
      setSaving(false);
    }
  }

  return (
    <div className="panel form subclass-wizard">
      <h2>{subclass ? `Editar ${subclass.name}` : "Crear una subclase"}</h2>
      <ol className="wizard-steps" aria-label="Pasos">
        {STEPS.map((label, index) => (
          <li key={label} className={index === step ? "current" : index < step ? "done" : ""}>
            <span className="wizard-step-number">{index + 1}</span> {label}
          </li>
        ))}
      </ol>

      {step === 0 && (
        <>
          <label className="field">
            <span>Nombre de la subclase *</span>
            <input
              value={draft.name}
              placeholder="Senda del Trueno"
              onChange={(event) => update({ name: event.target.value })}
              autoFocus
            />
          </label>
          <div className="edit-grid">
            <label className="field">
              <span>Reglas</span>
              <select value={draft.edition} onChange={(event) => update({ edition: event.target.value as Edition })}>
                <option value="2014">2014</option>
                <option value="2024">2024</option>
              </select>
            </label>
            <label className="field">
              <span>Clase</span>
              <select value={draft.classId} onChange={(event) => update({ classId: event.target.value })}>
                {classesFor(draft.edition).map((definition) => (
                  <option key={definition.id} value={definition.id}>
                    {definition.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="field">
            <span>Descripción</span>
            <textarea
              rows={4}
              value={draft.intro}
              placeholder="De qué trata la subclase. Sale arriba de sus rasgos en el menú de subclases."
              onChange={(event) => update({ intro: event.target.value })}
            />
          </label>
        </>
      )}

      {step === 1 && (
        <>
          <p className="hint">
            En las reglas {draft.edition}, {className} gana rasgos de subclase en los niveles {levels.join(", ")}.
            Puedes poner más de un rasgo en el mismo nivel.
          </p>
          <ul className="wizard-features">
            {draft.features.map((feature, index) => (
              <li key={index} className="wizard-feature">
                <div className="edit-grid">
                  <label className="field">
                    <span>Nivel</span>
                    <select
                      value={feature.level}
                      onChange={(event) => setFeature(index, { level: Number(event.target.value) })}
                    >
                      {LEVELS.map((level) => (
                        <option key={level} value={level}>
                          {level}
                          {levels.includes(level) ? " ★" : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="field">
                    <span>Nombre del rasgo *</span>
                    <input value={feature.name} onChange={(event) => setFeature(index, { name: event.target.value })} />
                  </label>
                </div>
                <label className="field">
                  <span>Qué dice el rasgo</span>
                  <textarea
                    rows={3}
                    value={feature.description}
                    onChange={(event) => setFeature(index, { description: event.target.value })}
                  />
                </label>
                <button
                  type="button"
                  className="button small button-danger"
                  onClick={() => update({ features: draft.features.filter((_, i) => i !== index) })}
                >
                  Quitar este rasgo
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="button"
            onClick={() => update({ features: [...draft.features, emptyFeature(levels[0] ?? 3)] })}
          >
            + Agregar rasgo
          </button>
          <p className="hint">★ = nivel en que la clase gana un rasgo de subclase.</p>
        </>
      )}

      {step === 2 && (
        <>
          <p className="hint">
            Elige de la lista lo que hace cada rasgo para que la hoja lo calcule. Si un rasgo solo es descriptivo,
            déjalo sin efectos.
          </p>
          {draft.features.map((feature, featureIndex) => (
            <FeatureEffects
              key={featureIndex}
              feature={feature}
              edition={draft.edition}
              onChange={(effects) => setFeature(featureIndex, { effects })}
            />
          ))}
        </>
      )}

      {step === 3 && <SubclassPreview draft={draft} className={className} />}

      {errors.length > 0 && (
        <ul className="form-errors">
          {errors.map((message, index) => (
            <li key={index}>{message}</li>
          ))}
        </ul>
      )}

      <div className="form-actions">
        <button type="button" className="button" onClick={() => (step === 0 ? onDone(null) : back())}>
          {step === 0 ? "Cancelar" : "Atrás"}
        </button>
        {step < STEPS.length - 1 ? (
          <button type="button" className="button button-primary" onClick={next}>
            Siguiente
          </button>
        ) : (
          <button type="button" className="button button-primary" disabled={saving} onClick={() => void save()}>
            {saving ? "Guardando…" : subclass ? "Guardar cambios" : "Crear subclase"}
          </button>
        )}
      </div>
    </div>
  );
}

function FeatureEffects({
  feature,
  edition,
  onChange,
}: {
  feature: CustomSubclassFeature;
  edition: Edition;
  onChange: (effects: SubclassEffect[]) => void;
}) {
  const setEffect = (index: number, effect: SubclassEffect) =>
    onChange(feature.effects.map((current, i) => (i === index ? effect : current)));

  return (
    <section className="wizard-feature">
      <h3>
        <span className="item-tag">Nivel {feature.level}</span> {feature.name}
      </h3>
      {feature.effects.length === 0 && <p className="muted">Sin efectos: solo se mostrará su texto.</p>}
      {feature.effects.map((effect, index) => (
        <div key={index} className="wizard-effect">
          <p className="wizard-effect-title">{effectKindLabels[effect.kind]}</p>
          <EffectFields effect={effect} edition={edition} onChange={(changed) => setEffect(index, changed)} />
          <button
            type="button"
            className="button small button-danger"
            onClick={() => onChange(feature.effects.filter((_, i) => i !== index))}
          >
            Quitar efecto
          </button>
        </div>
      ))}
      <label className="field">
        <span>Agregar un efecto</span>
        <select
          value=""
          onChange={(event) => {
            if (event.target.value) onChange([...feature.effects, newEffect(event.target.value as SubclassEffectKind)]);
          }}
        >
          <option value="">Elige qué hace…</option>
          {(Object.keys(effectKindLabels) as SubclassEffectKind[]).map((kind) => (
            <option key={kind} value={kind}>
              {effectKindLabels[kind]}
            </option>
          ))}
        </select>
      </label>
    </section>
  );
}

// Cómo se verá en el menú de subclases y en la hoja.
export function SubclassPreview({ draft, className }: { draft: SubclassDraft; className: string }) {
  return (
    <div className="subclass-preview">
      <h3>{draft.name}</h3>
      <p className="muted">
        Subclase de {className} · reglas {draft.edition} · Mis subclases
      </p>
      {draft.intro && <RulesText text={draft.intro} />}
      <ul className="subclass-levels">
        {draft.features.map((feature, index) => (
          <li key={index}>
            <p>
              <span className="item-tag">Nivel {feature.level}</span> <strong>{feature.name}</strong>
            </p>
            {feature.description && <RulesText text={feature.description} />}
            {feature.effects.length > 0 && (
              <ul className="wizard-effect-list">
                {feature.effects.map((effect, effectIndex) => (
                  <li key={effectIndex}>{describeSubclassEffect(effect)}</li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
