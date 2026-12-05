import { abilitySchema, damageTypeSchema, type Ability, type DamageType } from "../../models/character";
import {
  spellEffectSchema,
  spellResolutionSchema,
  type CantripScaling,
  type SpellEffect,
  type SpellResolution,
} from "../../models/spell";
import { abilityLabels, damageTypeLabels } from "../labels";

const resolutionLabels: Record<SpellResolution, string> = {
  attack: "Tirada de ataque de conjuro",
  save: "El objetivo hace una salvación",
  auto: "Impacta sin tirar (como Proyectil mágico)",
  heal: "Curación",
};

const NONE = "none";

interface SpellEffectFieldsProps {
  level: number;
  effect: SpellEffect | null;
  onChange: (effect: SpellEffect | null) => void;
}

const toInt = (text: string, fallback: number) => {
  const value = Number.parseInt(text, 10);
  return Number.isNaN(value) ? fallback : value;
};

// Campos de un hechizo personalizado para que la app sepa qué tirar al lanzarlo.
export default function SpellEffectFields({ level, effect, onChange }: SpellEffectFieldsProps) {
  const update = (changes: Partial<SpellEffect>) => effect && onChange({ ...effect, ...changes });

  function changeResolution(value: string) {
    if (value === NONE) return onChange(null);
    const resolution = value as SpellResolution;
    const base = effect ?? spellEffectSchema.parse({ resolution });
    onChange({
      ...base,
      resolution,
      save: resolution === "save" ? (base.save ?? "dex") : null,
      damageType: resolution === "heal" ? null : (base.damageType ?? "fire"),
    });
  }

  return (
    <fieldset className="field spell-effect-fields">
      <legend>Tiradas al lanzarlo</legend>
      <label className="field">
        <span>Cómo se resuelve</span>
        <select value={effect?.resolution ?? NONE} onChange={(event) => changeResolution(event.target.value)}>
          <option value={NONE}>Sin tiradas (solo gasta el espacio)</option>
          {spellResolutionSchema.options.map((option) => (
            <option key={option} value={option}>
              {resolutionLabels[option]}
            </option>
          ))}
        </select>
      </label>

      {effect && (
        <>
          <div className="edit-grid">
            {effect.resolution === "save" && (
              <label className="field">
                <span>Salvación de</span>
                <select
                  value={effect.save ?? "dex"}
                  onChange={(event) => update({ save: event.target.value as Ability })}
                >
                  {abilitySchema.options.map((ability) => (
                    <option key={ability} value={ability}>
                      {abilityLabels[ability].long}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="field">
              <span>{effect.resolution === "heal" ? "Dados de curación" : "Dados de daño"}</span>
              <input
                value={effect.dice}
                placeholder={effect.resolution === "save" ? "Ej. 8d6 (vacío si no hace daño)" : "Ej. 1d10"}
                onChange={(event) => update({ dice: event.target.value })}
              />
            </label>
            {effect.resolution !== "heal" && (
              <label className="field">
                <span>Tipo de daño</span>
                <select
                  value={effect.damageType ?? "fire"}
                  onChange={(event) => update({ damageType: event.target.value as DamageType })}
                >
                  {damageTypeSchema.options.map((type) => (
                    <option key={type} value={type}>
                      {damageTypeLabels[type]}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="field">
              <span>Número fijo extra</span>
              <input
                type="number"
                value={effect.bonus}
                onChange={(event) => update({ bonus: toInt(event.target.value, 0) })}
              />
            </label>
            <label className="field">
              <span>Rayos o dardos</span>
              <input
                type="number"
                min={1}
                value={effect.instances}
                onChange={(event) =>
                  update({
                    instances: Math.max(1, toInt(event.target.value, 1)),
                  })
                }
              />
            </label>
          </div>

          <div className="checkbox-row">
            <label className="checkbox">
              <input
                type="checkbox"
                checked={effect.addModifier}
                onChange={(event) => update({ addModifier: event.target.checked })}
              />
              Suma mi modificador de conjuros
            </label>
            {effect.resolution === "save" && (
              <label className="checkbox">
                <input
                  type="checkbox"
                  checked={effect.halfOnSave}
                  onChange={(event) => update({ halfOnSave: event.target.checked })}
                />
                Mitad de daño si supera la salvación
              </label>
            )}
          </div>

          {level === 0 ? (
            <label className="field">
              <span>Mejora con el nivel del personaje (5, 11 y 17)</span>
              <select
                value={effect.cantripScaling}
                onChange={(event) =>
                  update({
                    cantripScaling: event.target.value as CantripScaling,
                  })
                }
              >
                <option value="none">No mejora</option>
                <option value="dice">Suma un dado más cada vez</option>
                <option value="instances">Suma un rayo más cada vez</option>
              </select>
            </label>
          ) : (
            <div className="edit-grid">
              <label className="field">
                <span>Dados extra a niveles superiores</span>
                <input
                  value={effect.upcastDice}
                  placeholder="Ej. 1d6 (vacío si no sube)"
                  onChange={(event) => update({ upcastDice: event.target.value })}
                />
              </label>
              <label className="field">
                <span>…cada cuántos niveles de espacio</span>
                <input
                  type="number"
                  min={1}
                  value={effect.upcastEvery}
                  onChange={(event) =>
                    update({
                      upcastEvery: Math.max(1, toInt(event.target.value, 1)),
                    })
                  }
                />
              </label>
              <label className="field">
                <span>Rayos extra por nivel superior</span>
                <input
                  type="number"
                  min={0}
                  value={effect.upcastInstances}
                  onChange={(event) =>
                    update({
                      upcastInstances: Math.max(0, toInt(event.target.value, 0)),
                    })
                  }
                />
              </label>
            </div>
          )}
          <p className="hint">
            Ejemplos: Bola de fuego = salvación de Destreza, 8d6 de fuego, mitad si la supera, 1d6 extra por nivel.
            Curar heridas = curación, 1d8, suma tu modificador, 1d8 extra por nivel.
          </p>
        </>
      )}
    </fieldset>
  );
}
