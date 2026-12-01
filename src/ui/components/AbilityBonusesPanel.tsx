import { useState } from "react";
import { findBackground } from "../../content/characterOptions";
import { updateCharacter } from "../../db/characterRepository";
import type { Ability, AbilityBonus, Character } from "../../models/character";
import { addAbilityBonus, removeAbilityBonus, replaceBonusesFromSource } from "../../models/traits";
import { ABILITIES } from "../../rules/core/skills";
import { abilityLabels, formatModifier } from "../labels";

interface AbilityBonusesPanelProps {
  character: Character;
}

export default function AbilityBonusesPanel({ character }: AbilityBonusesPanelProps) {
  const [ability, setAbility] = useState<Ability>("str");
  const [value, setValue] = useState("1");
  const [source, setSource] = useState("");
  const [error, setError] = useState("");

  const background = findBackground(character.backgroundId);
  const saveBonuses = (abilityBonuses: AbilityBonus[]) => updateCharacter(character.id, { abilityBonuses });

  async function handleAdd() {
    const amount = Number(value);
    if (!Number.isInteger(amount) || amount === 0) {
      setError("El aumento debe ser un número entero distinto de 0.");
      return;
    }
    if (source.trim() === "") {
      setError("Indica de dónde viene, por ejemplo: Guanteletes de fuerza de ogro, regla de la casa…");
      return;
    }
    try {
      await saveBonuses(addAbilityBonus(character.abilityBonuses, ability, amount, source.trim()));
      setError("");
      setSource("");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "No se pudo guardar.");
    }
  }

  return (
    <section className="panel">
      <h2>Aumentos de característica</h2>
      <p className="hint">
        Se suman a la puntuación base. Vienen de tu raza (2014), tu trasfondo (2024), tus mejoras de nivel, objetos o
        reglas de la casa.
      </p>

      {background && background.abilityOptions.length === 3 && (
        <BackgroundBonusPicker
          character={character}
          backgroundName={background.name}
          options={background.abilityOptions}
        />
      )}

      {character.abilityBonuses.length === 0 ? (
        <p className="muted">Sin aumentos todavía.</p>
      ) : (
        <ul className="bonus-list">
          {character.abilityBonuses.map((bonus) => (
            <li key={bonus.id}>
              <strong>
                {abilityLabels[bonus.ability].short} {formatModifier(bonus.value)}
              </strong>
              <span className="muted">{bonus.source}</span>
              <button
                type="button"
                className="button small button-danger"
                aria-label={`Quitar ${abilityLabels[bonus.ability].long} ${formatModifier(bonus.value)}`}
                onClick={() => void saveBonuses(removeAbilityBonus(character.abilityBonuses, bonus.id))}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="spell-search">
        <select value={ability} aria-label="Característica" onChange={(e) => setAbility(e.target.value as Ability)}>
          {ABILITIES.map((option) => (
            <option key={option} value={option}>
              {abilityLabels[option].long}
            </option>
          ))}
        </select>
        <input
          type="number"
          value={value}
          aria-label="Cantidad"
          className="small-input"
          onChange={(e) => setValue(e.target.value)}
        />
        <input value={source} placeholder="De dónde viene" aria-label="Fuente" onChange={(e) => setSource(e.target.value)} />
        <button type="button" className="button" onClick={() => void handleAdd()}>
          Agregar aumento
        </button>
      </div>
      {error && <p className="field-error">{error}</p>}
    </section>
  );
}

interface BackgroundBonusPickerProps {
  character: Character;
  backgroundName: string;
  options: Ability[];
}

// Reglas 2024: el trasfondo da +2 a una y +1 a otra, o +1 a las tres de su lista.
function BackgroundBonusPicker({ character, backgroundName, options }: BackgroundBonusPickerProps) {
  const source = `Trasfondo: ${backgroundName}`;
  const current = character.abilityBonuses.filter((bonus) => bonus.source === source);
  const [mode, setMode] = useState<"2-1" | "1-1-1">("2-1");
  const [plusTwo, setPlusTwo] = useState<Ability>(options[0]);
  const [plusOne, setPlusOne] = useState<Ability>(options[1]);
  const [error, setError] = useState("");

  function apply() {
    if (mode === "2-1" && plusTwo === plusOne) {
      setError("Elige dos características distintas.");
      return;
    }
    const entries =
      mode === "2-1"
        ? [
            { ability: plusTwo, value: 2 },
            { ability: plusOne, value: 1 },
          ]
        : options.map((option) => ({ ability: option, value: 1 }));
    setError("");
    void updateCharacter(character.id, {
      abilityBonuses: replaceBonusesFromSource(character.abilityBonuses, source, entries),
    });
  }

  return (
    <div className="background-picker">
      <p>
        <strong>Trasfondo {backgroundName}:</strong>{" "}
        {current.length > 0
          ? current.map((bonus) => `${abilityLabels[bonus.ability].short} ${formatModifier(bonus.value)}`).join(", ")
          : "sin repartir todavía"}
      </p>
      <div className="spell-search">
        <select value={mode} aria-label="Forma de repartir" onChange={(e) => setMode(e.target.value as "2-1" | "1-1-1")}>
          <option value="2-1">+2 y +1</option>
          <option value="1-1-1">+1 a las tres</option>
        </select>
        {mode === "2-1" && (
          <>
            <select value={plusTwo} aria-label="Recibe +2" onChange={(e) => setPlusTwo(e.target.value as Ability)}>
              {options.map((option) => (
                <option key={option} value={option}>
                  +2 {abilityLabels[option].long}
                </option>
              ))}
            </select>
            <select value={plusOne} aria-label="Recibe +1" onChange={(e) => setPlusOne(e.target.value as Ability)}>
              {options.map((option) => (
                <option key={option} value={option}>
                  +1 {abilityLabels[option].long}
                </option>
              ))}
            </select>
          </>
        )}
        <button type="button" className="button" onClick={apply}>
          {current.length > 0 ? "Cambiar reparto" : "Aplicar"}
        </button>
      </div>
      {error && <p className="field-error">{error}</p>}
    </div>
  );
}
