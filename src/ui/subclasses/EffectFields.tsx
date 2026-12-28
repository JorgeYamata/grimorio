import { useState } from "react";
import type { Ability, DamageType, Edition, SkillId } from "../../models/character";
import type { SubclassEffect } from "../../models/subclass";
import { SKILLS } from "../../rules/core/skills";
import { useSpellCatalog } from "../hooks/useSpellCatalog";
import { abilityLabels, damageTypeLabels, skillLabels } from "../labels";
import { bonusTargetLabels } from "./subclassEffects";

interface EffectFieldsProps {
  effect: SubclassEffect;
  edition: Edition;
  onChange: (effect: SubclassEffect) => void;
}

const ABILITY_IDS = Object.keys(abilityLabels) as Ability[];
const DAMAGE_IDS = Object.keys(damageTypeLabels) as DamageType[];

// Los campos de cada tipo de efecto.
export default function EffectFields({ effect, edition, onChange }: EffectFieldsProps) {
  switch (effect.kind) {
    case "skill":
      return (
        <div className="edit-grid">
          <label className="field">
            <span>Habilidad</span>
            <select value={effect.skill} onChange={(e) => onChange({ ...effect, skill: e.target.value as SkillId })}>
              {SKILLS.map((skill) => (
                <option key={skill.id} value={skill.id}>
                  {skillLabels[skill.id]}
                </option>
              ))}
            </select>
          </label>
          <label className="checkbox">
            <input
              type="checkbox"
              checked={effect.expertise}
              onChange={(e) => onChange({ ...effect, expertise: e.target.checked })}
            />
            Pericia (doble competencia)
          </label>
        </div>
      );
    case "save":
      return (
        <label className="field">
          <span>Tirada de salvación</span>
          <select value={effect.ability} onChange={(e) => onChange({ ...effect, ability: e.target.value as Ability })}>
            {ABILITY_IDS.map((ability) => (
              <option key={ability} value={ability}>
                {abilityLabels[ability].long}
              </option>
            ))}
          </select>
        </label>
      );
    case "proficiency":
      return (
        <label className="field">
          <span>En qué eres competente</span>
          <input
            value={effect.text}
            placeholder="Armadura pesada, herramientas de herrero, idioma Dracónico…"
            onChange={(e) => onChange({ ...effect, text: e.target.value })}
          />
        </label>
      );
    case "bonus":
      return (
        <div className="edit-grid">
          <label className="field">
            <span>A qué</span>
            <select
              value={effect.target}
              onChange={(e) => onChange({ ...effect, target: e.target.value as typeof effect.target })}
            >
              {(Object.keys(bonusTargetLabels) as (typeof effect.target)[]).map((target) => (
                <option key={target} value={target}>
                  {bonusTargetLabels[target]}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{effect.target === "speed" ? "Pies extra" : "Bono"}</span>
            <input
              type="number"
              value={effect.value}
              step={effect.target === "speed" ? 5 : 1}
              onChange={(e) => onChange({ ...effect, value: Math.trunc(Number(e.target.value) || 0) })}
            />
          </label>
          <label className="checkbox">
            <input
              type="checkbox"
              checked={effect.addProficiency}
              onChange={(e) => onChange({ ...effect, addProficiency: e.target.checked })}
            />
            Además suma tu bonificador por competencia
          </label>
          <label className="checkbox">
            <input
              type="checkbox"
              checked={effect.condition === "armored"}
              onChange={(e) => onChange({ ...effect, condition: e.target.checked ? "armored" : "always" })}
            />
            Solo con armadura puesta
          </label>
        </div>
      );
    case "advantage":
      return (
        <div className="edit-grid">
          <label className="field">
            <span>Qué da</span>
            <select
              value={effect.mode}
              onChange={(e) => onChange({ ...effect, mode: e.target.value as typeof effect.mode })}
            >
              <option value="advantage">Ventaja</option>
              <option value="disadvantage">Desventaja</option>
            </select>
          </label>
          <label className="field">
            <span>En</span>
            <select
              value={effect.on}
              onChange={(e) =>
                onChange({ ...effect, on: e.target.value as typeof effect.on, skill: null, ability: null })
              }
            >
              <option value="check">Pruebas de característica o habilidad</option>
              <option value="save">Tiradas de salvación</option>
              <option value="attack">Tiradas de ataque</option>
              <option value="initiative">Iniciativa</option>
            </select>
          </label>
          {(effect.on === "check" || effect.on === "save") && (
            <label className="field">
              <span>De qué característica</span>
              <select
                value={effect.ability ?? ""}
                onChange={(e) =>
                  onChange({ ...effect, ability: (e.target.value || null) as Ability | null, skill: null })
                }
              >
                <option value="">Todas</option>
                {ABILITY_IDS.map((ability) => (
                  <option key={ability} value={ability}>
                    {abilityLabels[ability].long}
                  </option>
                ))}
              </select>
            </label>
          )}
          {effect.on === "check" && (
            <label className="field">
              <span>Solo una habilidad (opcional)</span>
              <select
                value={effect.skill ?? ""}
                onChange={(e) =>
                  onChange({ ...effect, skill: (e.target.value || null) as SkillId | null, ability: null })
                }
              >
                <option value="">Cualquiera</option>
                {SKILLS.map((skill) => (
                  <option key={skill.id} value={skill.id}>
                    {skillLabels[skill.id]}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      );
    case "extraDamage":
      return (
        <div className="edit-grid">
          <label className="field">
            <span>Dados</span>
            <input
              value={effect.dice}
              placeholder="1d6"
              onChange={(e) => onChange({ ...effect, dice: e.target.value })}
            />
          </label>
          <label className="field">
            <span>Tipo de daño</span>
            <select
              value={effect.damageType ?? ""}
              onChange={(e) => onChange({ ...effect, damageType: (e.target.value || null) as DamageType | null })}
            >
              <option value="">El mismo del ataque</option>
              {DAMAGE_IDS.map((type) => (
                <option key={type} value={type}>
                  {damageTypeLabels[type]}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Cuándo (opcional)</span>
            <input
              value={effect.note}
              placeholder="una vez por turno, con armas cuerpo a cuerpo…"
              onChange={(e) => onChange({ ...effect, note: e.target.value })}
            />
          </label>
        </div>
      );
    case "resource":
      return (
        <div className="edit-grid">
          <label className="field">
            <span>Nombre del recurso</span>
            <input
              value={effect.name}
              placeholder="Canalizar divinidad, Furia del trueno…"
              onChange={(e) => onChange({ ...effect, name: e.target.value })}
            />
          </label>
          <label className="field">
            <span>Usos</span>
            <select
              value={effect.uses}
              onChange={(e) => onChange({ ...effect, uses: e.target.value as typeof effect.uses })}
            >
              <option value="fixed">Un número fijo</option>
              <option value="proficiency">Igual a tu bonificador por competencia</option>
              <option value="ability">Igual a un modificador de característica</option>
            </select>
          </label>
          {effect.uses === "fixed" && (
            <label className="field">
              <span>Cuántos</span>
              <input
                type="number"
                min={1}
                max={20}
                value={effect.fixed}
                onChange={(e) => onChange({ ...effect, fixed: Math.max(1, Math.trunc(Number(e.target.value) || 1)) })}
              />
            </label>
          )}
          {effect.uses === "ability" && (
            <label className="field">
              <span>Característica</span>
              <select
                value={effect.ability}
                onChange={(e) => onChange({ ...effect, ability: e.target.value as Ability })}
              >
                {ABILITY_IDS.map((ability) => (
                  <option key={ability} value={ability}>
                    {abilityLabels[ability].long}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="field">
            <span>Se recupera con</span>
            <select
              value={effect.recharge}
              onChange={(e) => onChange({ ...effect, recharge: e.target.value as typeof effect.recharge })}
            >
              <option value="long">Descanso largo</option>
              <option value="short">Descanso corto o largo</option>
            </select>
          </label>
          <label className="field">
            <span>Dados al usarlo (opcional)</span>
            <input
              value={effect.dice}
              placeholder="2d6"
              onChange={(e) => onChange({ ...effect, dice: e.target.value })}
            />
          </label>
        </div>
      );
    case "spells":
      return <SpellsField effect={effect} edition={edition} onChange={onChange} />;
    case "hp":
      return (
        <label className="field">
          <span>PG extra por cada nivel de la clase</span>
          <input
            type="number"
            min={1}
            max={5}
            value={effect.perLevel}
            onChange={(e) => onChange({ ...effect, perLevel: Math.max(1, Math.trunc(Number(e.target.value) || 1)) })}
          />
        </label>
      );
    case "other":
      return (
        <div className="edit-grid">
          <label className="field">
            <span>Qué hace</span>
            <input
              value={effect.text}
              placeholder="Puedes respirar bajo el agua"
              onChange={(e) => onChange({ ...effect, text: e.target.value })}
            />
          </label>
          <label className="field">
            <span>Dados para tirar (opcional)</span>
            <input
              value={effect.dice}
              placeholder="1d8"
              onChange={(e) => onChange({ ...effect, dice: e.target.value })}
            />
          </label>
        </div>
      );
  }
}

// Hechizos siempre preparados: se buscan por nombre en el catálogo de la misma edición.
function SpellsField({
  effect,
  edition,
  onChange,
}: {
  effect: Extract<SubclassEffect, { kind: "spells" }>;
  edition: Edition;
  onChange: (effect: SubclassEffect) => void;
}) {
  const catalog = useSpellCatalog();
  const [typed, setTyped] = useState("");
  const names = [...new Set(catalog.all.filter((spell) => spell.edition === edition).map((spell) => spell.name))].sort(
    (a, b) => a.localeCompare(b, "es"),
  );
  const listId = `hechizos-${edition}`;

  function add() {
    const name = typed.trim();
    if (!name || effect.spells.includes(name)) return;
    onChange({ ...effect, spells: [...effect.spells, name] });
    setTyped("");
  }

  return (
    <div className="field">
      <span>Hechizos</span>
      {effect.spells.length > 0 && (
        <div className="chip-list">
          {effect.spells.map((name) => (
            <button
              key={name}
              type="button"
              className="chip active"
              title="Quitar"
              onClick={() => onChange({ ...effect, spells: effect.spells.filter((spell) => spell !== name) })}
            >
              {name} ✕
            </button>
          ))}
        </div>
      )}
      <div className="spell-search">
        <input
          list={listId}
          value={typed}
          placeholder="Escribe el nombre de un hechizo"
          onChange={(e) => setTyped(e.target.value)}
          onBlur={add}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
        />
        <button type="button" className="button" onClick={add}>
          Agregar
        </button>
      </div>
      <datalist id={listId}>
        {names.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
      {typed.trim() && !names.includes(typed.trim()) && (
        <p className="hint">Ese nombre no está en el catálogo {edition}: se guardará igual, pero solo como texto.</p>
      )}
    </div>
  );
}
