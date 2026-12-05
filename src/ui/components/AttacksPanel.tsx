import { useState } from "react";
import { Link } from "react-router";
import { useCloudState } from "../../cloud/cloudSync";
import type { Character } from "../../models/character";
import type { CharacterStats } from "../../rules/characterStats";
import { attackableWeapons, criticalFormula, unarmedStrike, weaponAttack } from "../../rules/core/attacks";
import { d20Formula } from "../../rules/dice";
import { roll } from "../dice/diceStore";
import { abilityLabels, damageTypeLabels, formatModifier } from "../labels";
import { useOnlineStatus } from "../pwa/connection";

interface AttacksPanelProps {
  character: Character;
  stats: CharacterStats;
}

// Ataques del personaje: cada arma con su tirada de ataque, su daño y su crítico.
export default function AttacksPanel({ character, stats }: AttacksPanelProps) {
  const cloud = useCloudState();
  const online = useOnlineStatus() && cloud.userId !== null;
  const [twoHanded, setTwoHanded] = useState<Record<string, boolean>>({});
  const weapons = attackableWeapons(character.inventory);
  const unarmed = unarmedStrike(stats.modifiers, stats.proficiencyBonus);

  const rollThis = (formula: string, label: string) => void roll({ formula, label, character, online });

  return (
    <section className="panel">
      <h2>Ataques</h2>

      <ul className="attack-list">
        {weapons.map((item) => {
          const attack = weaponAttack(item.weapon, stats.modifiers, stats.proficiencyBonus);
          const useTwoHands = Boolean(twoHanded[item.id] && attack.versatileDamage);
          const damage = useTwoHands ? attack.versatileDamage! : attack.damage;
          const damageLabel = `${item.name} (${damageTypeLabels[item.weapon.damageType]})`;
          return (
            <li key={item.id} className="attack-item">
              <div className="attack-name">
                <strong>{item.name}</strong>
                {item.equipped && <span className="item-tag">Equipada</span>}
                <p className="hint">
                  {abilityLabels[attack.ability].short}
                  {item.weapon.proficient ? " + competencia" : " (sin competencia)"}
                  {item.weapon.range && ` · alcance ${item.weapon.range}`}
                  {item.weapon.attackBonus !== 0 && ` · arma ${formatModifier(item.weapon.attackBonus)}`}
                </p>
              </div>

              {attack.valid ? (
                <div className="attack-actions">
                  <button
                    type="button"
                    className="roll-button"
                    onClick={() => rollThis(d20Formula(attack.attackBonus), `Ataque con ${item.name}`)}
                  >
                    🎲 Ataque {formatModifier(attack.attackBonus)}
                  </button>
                  <button type="button" className="roll-button" onClick={() => rollThis(damage, `Daño de ${damageLabel}`)}>
                    🎲 Daño {damage}
                  </button>
                  <button
                    type="button"
                    className="roll-button"
                    onClick={() => rollThis(criticalFormula(damage), `Crítico de ${damageLabel}`)}
                  >
                    💥 Crítico {criticalFormula(damage)}
                  </button>
                  {attack.versatileDamage && (
                    <label className="checkbox">
                      <input
                        type="checkbox"
                        checked={useTwoHands}
                        onChange={(e) => setTwoHanded({ ...twoHanded, [item.id]: e.target.checked })}
                      />
                      A dos manos
                    </label>
                  )}
                </div>
              ) : (
                <p className="field-error">Los dados de daño de esta arma no se entienden. Corrígelos en Inventario.</p>
              )}
            </li>
          );
        })}

        <li className="attack-item">
          <div className="attack-name">
            <strong>Golpe desarmado</strong>
            <p className="hint">FUE + competencia · daño fijo</p>
          </div>
          <div className="attack-actions">
            <button
              type="button"
              className="roll-button"
              onClick={() => rollThis(d20Formula(unarmed.attackBonus), "Golpe desarmado")}
            >
              🎲 Ataque {formatModifier(unarmed.attackBonus)}
            </button>
            <span className="muted">Daño: {unarmed.damage} contundente</span>
          </div>
        </li>
      </ul>

      {weapons.length === 0 && (
        <p className="hint">
          Agrega armas en <Link to="../inventario">Inventario</Link> (hay un catálogo con todas las del SRD).
        </p>
      )}
      <p className="hint">
        Si el personaje está en una mesa, las tiradas se comparten. Estilos de combate como Tiro con arco o Duelista, y
        el ataque con la mano torpe, todavía se suman a mano con el bonificador del arma.
      </p>
    </section>
  );
}
