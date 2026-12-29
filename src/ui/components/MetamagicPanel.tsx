import { useState } from "react";
import { updateCharacter } from "../../db/characterRepository";
import type { Character } from "../../models/character";
import type { CharacterStats } from "../../rules/characterStats";
import { changeResourceUse, classResources } from "../../rules/core/classFeatures";
import {
  chosenMetamagic,
  METAMAGIC_KEY,
  metamagicCost,
  metamagicCount,
  metamagicOptions,
  type MetamagicId,
} from "../../rules/core/sorcery";

// Metamagia: eliges tus opciones y cada botón gasta sus puntos de hechicería.
export default function MetamagicPanel({ character, stats }: { character: Character; stats: CharacterStats }) {
  const [choosing, setChoosing] = useState(false);
  const [twinLevel, setTwinLevel] = useState(1);
  const [message, setMessage] = useState("");
  const count = metamagicCount(character);
  if (count === 0) return null;

  const points = classResources(character, stats.modifiers, stats.proficiencyBonus).find(
    (status) => status.key === "sorcerer:sorceryPoints",
  );
  const options = metamagicOptions(character.edition);
  const chosen = chosenMetamagic(character.classChoices);
  const known = options.filter((option) => chosen.includes(option.id));

  const toggle = (id: MetamagicId, on: boolean) => {
    const next = on ? [...chosen, id] : chosen.filter((item) => item !== id);
    void updateCharacter(character.id, {
      classChoices: { ...character.classChoices, [METAMAGIC_KEY]: next.join(",") },
    });
  };
  const spend = (name: string, cost: number) => {
    if (!points || points.remaining < cost) return;
    void updateCharacter(character.id, {
      resourcesUsed: changeResourceUse(character.resourcesUsed ?? {}, points, cost),
    });
    setMessage(`${name}: gastaste ${cost} ${cost === 1 ? "punto" : "puntos"} de hechicería.`);
  };

  return (
    <div className="slot-recovery">
      <h3>Metamagia</h3>
      <p className="hint">
        Puntos de hechicería: <strong>{points?.remaining ?? 0}</strong> de {points?.max ?? 0}. Conoces {known.length} de{" "}
        {count} opciones. Normalmente solo una por conjuro.
      </p>
      {known.length > 0 && (
        <div className="attack-actions">
          {known.map((option) => {
            const cost = metamagicCost(option, twinLevel);
            return (
              <button
                key={option.id}
                type="button"
                className="button small"
                title={option.text}
                disabled={!points || points.remaining < cost}
                onClick={() => spend(option.name, cost)}
              >
                {option.name} ({cost})
              </button>
            );
          })}
          {known.some((option) => option.cost === "spellLevel") && (
            <label className="checkbox">
              Nivel del conjuro gemelo
              <select className="small-select" value={twinLevel} onChange={(e) => setTwinLevel(Number(e.target.value))}>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((level) => (
                  <option key={level} value={level}>
                    {level === 1 ? "truco o 1" : level}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}
      {message && <p className="hint">{message}</p>}
      <button type="button" className="link-button" onClick={() => setChoosing(!choosing)}>
        {choosing ? "Listo" : known.length === 0 ? "Elegir tus metamagias" : "Cambiar tus metamagias"}
      </button>
      {choosing && (
        <ul className="metamagic-list">
          {options.map((option) => {
            const on = chosen.includes(option.id);
            return (
              <li key={option.id}>
                <label className="checkbox">
                  <input
                    type="checkbox"
                    checked={on}
                    disabled={!on && chosen.length >= count}
                    onChange={(e) => toggle(option.id, e.target.checked)}
                  />
                  <strong>{option.name}</strong> ({option.cost === "spellLevel" ? "nivel del conjuro" : option.cost}):{" "}
                  {option.text}
                </label>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
