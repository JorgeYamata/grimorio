import { useState } from "react";
import { useOutletContext } from "react-router";
import { featsFor, findFeat } from "../../../content/characterOptions";
import { updateCharacter } from "../../../db/characterRepository";
import {
  featCategorySchema,
  featInstanceSchema,
  type Character,
  type FeatCategory,
  type FeatEffect,
  type FeatInstance,
  type ItemEffect,
} from "../../../models/character";
import { addFeat, featFromDefinition, removeFeat } from "../../../models/traits";
import ClassFeaturesPanel from "../../components/ClassFeaturesPanel";
import ItemEffectsEditor from "../../components/ItemEffectsEditor";
import { describeItemEffect } from "../../components/itemEffectLabels";
import RulesText from "../../components/RulesText";
import { describeEffect, effectTargetLabels, featCategoryLabels } from "../../labels";
import { convertDistances, useDistanceUnits } from "../../units";

export default function FeatsTab() {
  const character = useOutletContext<Character>();
  const units = useDistanceUnits();
  const [catalogId, setCatalogId] = useState("");
  const [catalogSource, setCatalogSource] = useState("");
  const [showCustom, setShowCustom] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null); // dote con su editor de efectos abierto

  const available = featsFor(character.edition);
  const selected = findFeat(catalogId);
  const saveFeats = (feats: FeatInstance[]) => updateCharacter(character.id, { feats });

  async function addFromCatalog() {
    if (!selected) return;
    await saveFeats(addFeat(character.feats, featFromDefinition(selected, catalogSource.trim() || "Elegida")));
    setCatalogId("");
    setCatalogSource("");
  }

  const saveSheetEffects = (feat: FeatInstance, sheetEffects: ItemEffect[]) =>
    saveFeats(character.feats.map((item) => (item.id === feat.id ? { ...item, sheetEffects } : item)));

  function handleRemove(feat: FeatInstance) {
    if (window.confirm(`¿Quitar "${feat.name}"?`)) void saveFeats(removeFeat(character.feats, feat.id));
  }

  return (
    <div className="feats">
      <ClassFeaturesPanel character={character} />

      <section className="panel">
        <h2>Dotes y otros rasgos</h2>
        {character.feats.length === 0 ? (
          <p className="muted">Sin dotes todavía. En 2024, tu trasfondo te da una dote de origen.</p>
        ) : (
          <ul className="feat-list">
            {character.feats.map((feat) => (
              <li key={feat.id} className="feat-item">
                <div>
                  <strong>{feat.name}</strong> <span className="item-tag">{featCategoryLabels[feat.category]}</span>
                  {feat.source && <p className="muted">{feat.source}</p>}
                  {feat.description && <p>{feat.description}</p>}
                  <FeatFullText featId={feat.featId} />
                  {(feat.effects.length > 0 || feat.sheetEffects.length > 0) && (
                    <p className="hint">
                      Se aplica solo:{" "}
                      {convertDistances(
                        [...feat.effects.map(describeEffect), ...feat.sheetEffects.map(describeItemEffect)].join(" · "),
                        units,
                      )}
                    </p>
                  )}
                  {editingId === feat.id && (
                    <ItemEffectsEditor
                      effects={feat.sheetEffects}
                      onSave={(effects) => saveSheetEffects(feat, effects)}
                      title="Efectos de la dote"
                      hint="Siempre activos: salvaciones, ventajas, resistencias y daño con armas (por ejemplo, el −5/+10 de una dote de tu manual)."
                    />
                  )}
                </div>
                <button
                  type="button"
                  className="button small"
                  aria-expanded={editingId === feat.id}
                  onClick={() => setEditingId(editingId === feat.id ? null : feat.id)}
                >
                  {editingId === feat.id ? "Listo" : "Efectos"}
                </button>
                <button
                  type="button"
                  className="button small button-danger"
                  aria-label={`Quitar ${feat.name}`}
                  onClick={() => handleRemove(feat)}
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel">
        <h2>Agregar del catálogo</h2>
        <div className="spell-search">
          <select value={catalogId} aria-label="Dote del catálogo" onChange={(e) => setCatalogId(e.target.value)}>
            <option value="">Elige una dote…</option>
            {featCategorySchema.options.map((category) => {
              const group = available.filter((feat) => feat.category === category);
              if (group.length === 0) return null;
              return (
                <optgroup key={category} label={featCategoryLabels[category]}>
                  {group.map((feat) => (
                    <option key={feat.id} value={feat.id}>
                      {feat.name}
                      {feat.id.startsWith("pack:") ? ` · ${feat.source}` : ""}
                    </option>
                  ))}
                </optgroup>
              );
            })}
          </select>
          <input
            value={catalogSource}
            placeholder="De dónde viene (p. ej. Nivel 4)"
            aria-label="Fuente de la dote"
            onChange={(e) => setCatalogSource(e.target.value)}
          />
          <button type="button" className="button" disabled={!selected} onClick={() => void addFromCatalog()}>
            Agregar
          </button>
        </div>
        {selected && (
          <details className="feat-text" open>
            <summary>
              {selected.id.startsWith("pack:") ? `Texto de «${selected.source}»` : "Texto completo del SRD"}
            </summary>
            <RulesText text={selected.text} />
          </details>
        )}
        <p className="hint">
          Solo se muestran dotes de las reglas {character.edition}. Para una Mejora de característica, usa "Subir de
          nivel" en la pestaña Progreso: reparte los puntos por ti.
        </p>
      </section>

      <section className="panel">
        <div className="section-header">
          <h2>Dote o rasgo personalizado</h2>
          <button type="button" className="button small" onClick={() => setShowCustom(!showCustom)}>
            {showCustom ? "Cerrar" : "+ Nueva"}
          </button>
        </div>
        <p className="hint">
          Para dotes de tus libros o rasgos de clase. Si suman a la CA, la iniciativa o la velocidad, agrega un efecto y
          la app lo aplicará sola. Para salvaciones, ventajas, resistencias o daño con armas, guarda la dote y toca
          "Efectos".
        </p>
        {showCustom && (
          <CustomFeatForm
            onSave={async (feat) => {
              await saveFeats(addFeat(character.feats, feat));
              setShowCustom(false);
            }}
          />
        )}
      </section>
    </div>
  );
}

// El texto oficial se lee del catálogo, así no se guarda repetido en cada personaje.
function FeatFullText({ featId }: { featId: string | null }) {
  const definition = findFeat(featId);
  if (!definition?.text) return null;
  return (
    <details className="feat-text">
      <summary>
        {definition.id.startsWith("pack:") ? `Texto de «${definition.source}»` : "Texto completo del SRD"}
      </summary>
      <RulesText text={definition.text} />
    </details>
  );
}

interface CustomFeatFormProps {
  onSave: (feat: FeatInstance) => Promise<void>;
}

const newEffect = (): FeatEffect => ({ target: "ac", value: 1, addProficiency: false, condition: "always" });

function CustomFeatForm({ onSave }: CustomFeatFormProps) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState<FeatCategory>("other");
  const [source, setSource] = useState("");
  const [description, setDescription] = useState("");
  const [effects, setEffects] = useState<FeatEffect[]>([]);
  const [errors, setErrors] = useState<string[]>([]);

  const updateEffect = (index: number, changes: Partial<FeatEffect>) =>
    setEffects(effects.map((effect, i) => (i === index ? { ...effect, ...changes } : effect)));

  async function handleSubmit() {
    const result = featInstanceSchema.safeParse({
      id: crypto.randomUUID(),
      featId: null,
      name,
      category,
      source,
      description,
      effects,
    });
    if (!result.success) {
      setErrors(result.error.issues.map((issue) => issue.message));
      return;
    }
    await onSave(result.data);
  }

  return (
    <div className="form">
      <div className="edit-grid">
        <label className="field">
          <span>Nombre *</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Duro de pelar" />
        </label>
        <label className="field">
          <span>Tipo</span>
          <select value={category} onChange={(e) => setCategory(e.target.value as FeatCategory)}>
            {featCategorySchema.options.map((option) => (
              <option key={option} value={option}>
                {featCategoryLabels[option]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>De dónde viene</span>
          <input
            value={source}
            onChange={(e) => setSource(e.target.value)}
            placeholder="Ej. Nivel 8, Manual del jugador"
          />
        </label>
      </div>
      <label className="field">
        <span>Descripción</span>
        <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
      </label>

      <fieldset className="field">
        <legend>Efectos automáticos</legend>
        {effects.map((effect, index) => (
          <div key={index} className="spell-search">
            <select
              value={effect.target}
              aria-label="Qué modifica"
              onChange={(e) => updateEffect(index, { target: e.target.value as FeatEffect["target"] })}
            >
              {(Object.keys(effectTargetLabels) as FeatEffect["target"][]).map((target) => (
                <option key={target} value={target}>
                  {effectTargetLabels[target]}
                </option>
              ))}
            </select>
            <input
              type="number"
              value={effect.value}
              aria-label="Cantidad"
              className="small-input"
              onChange={(e) => updateEffect(index, { value: Number(e.target.value) })}
            />
            <label className="checkbox">
              <input
                type="checkbox"
                checked={effect.addProficiency}
                onChange={(e) => updateEffect(index, { addProficiency: e.target.checked })}
              />
              + competencia
            </label>
            <select
              value={effect.condition}
              aria-label="Cuándo aplica"
              onChange={(e) => updateEffect(index, { condition: e.target.value as FeatEffect["condition"] })}
            >
              <option value="always">Siempre</option>
              <option value="armored">Solo con armadura</option>
            </select>
            <button
              type="button"
              className="button small button-danger"
              aria-label="Quitar efecto"
              onClick={() => setEffects(effects.filter((_, i) => i !== index))}
            >
              ✕
            </button>
          </div>
        ))}
        <button type="button" className="button small" onClick={() => setEffects([...effects, newEffect()])}>
          + Agregar efecto
        </button>
      </fieldset>

      {errors.length > 0 && (
        <ul className="form-errors">
          {errors.map((message, index) => (
            <li key={index}>{message}</li>
          ))}
        </ul>
      )}

      <div className="form-actions">
        <button type="button" className="button button-primary" onClick={() => void handleSubmit()}>
          Guardar dote
        </button>
      </div>
    </div>
  );
}
