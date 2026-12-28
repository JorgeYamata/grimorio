import {
  abilitySchema,
  damageTypeSchema,
  skillIdSchema,
  type Ability,
  type DamageType,
  type ItemEffect,
  type SkillId,
} from "../../models/character";
import { abilityLabels, damageTypeLabels, skillLabels } from "../labels";
import {
  describeItemEffect,
  itemEffectKindLabels as kindLabels,
  itemEffectOnLabels as onLabels,
  itemEffectTargetLabels as targetLabels,
  newItemEffect as newEffect,
  type BonusTarget,
  type Kind,
} from "./itemEffectLabels";

// Efectos calculables de un objeto mágico: se eligen de una lista para que la hoja los aplique sola.

interface ItemEffectsEditorProps {
  effects: ItemEffect[];
  onSave: (effects: ItemEffect[]) => unknown;
}

export default function ItemEffectsEditor({ effects, onSave }: ItemEffectsEditorProps) {
  const change = (index: number, effect: ItemEffect) => onSave(effects.map((item, i) => (i === index ? effect : item)));
  const remove = (index: number) => onSave(effects.filter((_, i) => i !== index));

  return (
    <div className="item-effects">
      <h3>Efectos del objeto</h3>
      <p className="hint">
        La hoja los suma sola mientras el objeto funciona (equipado, o sintonizado si lo necesita).
      </p>
      {effects.length > 0 && (
        <ul className="item-effect-list">
          {effects.map((effect, index) => (
            <li key={index} className="item-effect">
              <EffectRow effect={effect} onChange={(next) => change(index, next)} />
              <button
                type="button"
                className="button small button-danger"
                aria-label={`Quitar el efecto ${describeItemEffect(effect)}`}
                onClick={() => remove(index)}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
      <label className="field">
        <span>Agregar efecto</span>
        <select
          value=""
          onChange={(event) => {
            if (event.target.value) onSave([...effects, newEffect(event.target.value as Kind)]);
          }}
        >
          <option value="">Elige qué hace…</option>
          {(Object.keys(kindLabels) as Kind[]).map((kind) => (
            <option key={kind} value={kind}>
              {kindLabels[kind]}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

function NumberInput({ label, value, onSave }: { label: string; value: number; onSave: (value: number) => void }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input
        type="number"
        defaultValue={value}
        key={value}
        onBlur={(event) => {
          const next = Math.trunc(Number(event.target.value));
          if (Number.isFinite(next) && next !== value) onSave(next);
        }}
      />
    </label>
  );
}

function EffectRow({ effect, onChange }: { effect: ItemEffect; onChange: (effect: ItemEffect) => void }) {
  switch (effect.kind) {
    case "setScore":
      return (
        <div className="item-effect-fields">
          <strong>{kindLabels.setScore}</strong>
          <label className="field">
            <span>Característica</span>
            <select
              value={effect.ability}
              onChange={(e) => onChange({ ...effect, ability: e.target.value as Ability })}
            >
              {abilitySchema.options.map((ability) => (
                <option key={ability} value={ability}>
                  {abilityLabels[ability].long}
                </option>
              ))}
            </select>
          </label>
          <NumberInput
            label="Pasa a ser"
            value={effect.score}
            onSave={(score) => onChange({ ...effect, score: Math.min(30, Math.max(1, score)) })}
          />
        </div>
      );
    case "bonus":
      return (
        <div className="item-effect-fields">
          <strong>{kindLabels.bonus}</strong>
          <label className="field">
            <span>A qué</span>
            <select
              value={effect.target}
              onChange={(e) => onChange({ ...effect, target: e.target.value as BonusTarget })}
            >
              {(Object.keys(targetLabels) as BonusTarget[]).map((target) => (
                <option key={target} value={target}>
                  {targetLabels[target]}
                </option>
              ))}
            </select>
          </label>
          <NumberInput
            label="Cuánto"
            value={effect.value}
            onSave={(value) => onChange({ ...effect, value: Math.min(30, Math.max(-10, value)) })}
          />
          <label className="field">
            <span>Cuándo</span>
            <select
              value={effect.condition}
              onChange={(e) => onChange({ ...effect, condition: e.target.value as "always" | "unarmored" })}
            >
              <option value="always">Siempre</option>
              <option value="unarmored">Sin armadura ni escudo</option>
            </select>
          </label>
        </div>
      );
    case "advantage":
      return (
        <div className="item-effect-fields">
          <strong>{kindLabels.advantage}</strong>
          <label className="field">
            <span>Tipo</span>
            <select
              value={effect.mode}
              onChange={(e) => onChange({ ...effect, mode: e.target.value as "advantage" | "disadvantage" })}
            >
              <option value="advantage">Ventaja</option>
              <option value="disadvantage">Desventaja</option>
            </select>
          </label>
          <label className="field">
            <span>En</span>
            <select
              value={effect.on}
              onChange={(e) => {
                const on = e.target.value as keyof typeof onLabels;
                onChange({ ...effect, on, skill: on === "check" ? effect.skill : null });
              }}
            >
              {(Object.keys(onLabels) as (keyof typeof onLabels)[]).map((on) => (
                <option key={on} value={on}>
                  {onLabels[on]}
                </option>
              ))}
            </select>
          </label>
          {(effect.on === "check" || effect.on === "save") && (
            <label className="field">
              <span>Característica</span>
              <select
                value={effect.ability ?? ""}
                onChange={(e) => onChange({ ...effect, ability: (e.target.value || null) as Ability | null })}
              >
                <option value="">Todas</option>
                {abilitySchema.options.map((ability) => (
                  <option key={ability} value={ability}>
                    {abilityLabels[ability].long}
                  </option>
                ))}
              </select>
            </label>
          )}
          {effect.on === "check" && (
            <label className="field">
              <span>Habilidad</span>
              <select
                value={effect.skill ?? ""}
                onChange={(e) => onChange({ ...effect, skill: (e.target.value || null) as SkillId | null })}
              >
                <option value="">Cualquiera</option>
                {skillIdSchema.options.map((skill) => (
                  <option key={skill} value={skill}>
                    {skillLabels[skill]}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      );
    case "resistance":
      return (
        <div className="item-effect-fields">
          <strong>{kindLabels.resistance}</strong>
          <label className="field">
            <span>Tipo de daño</span>
            <select
              value={effect.damageType}
              onChange={(e) => onChange({ ...effect, damageType: e.target.value as DamageType })}
            >
              {damageTypeSchema.options.map((type) => (
                <option key={type} value={type}>
                  {damageTypeLabels[type]}
                </option>
              ))}
            </select>
          </label>
        </div>
      );
  }
}
