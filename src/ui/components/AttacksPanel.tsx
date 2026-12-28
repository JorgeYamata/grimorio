import { useState } from "react";
import { Link } from "react-router";
import { useCloudState } from "../../cloud/cloudSync";
import { updateCharacter } from "../../db/characterRepository";
import type { Character, CriticalRule } from "../../models/character";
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
  // Armas guardadas antes de la 12.2 (sin datos de ataque) para avisar cómo completarlas.
  const withoutData = character.inventory.filter((item) => item.category === "weapon" && item.weapon === null);
  const unarmedBase = unarmedStrike(stats.modifiers, stats.proficiencyBonus);
  const unarmed = { ...unarmedBase, attackBonus: unarmedBase.attackBonus + stats.attackBonus };

  const critical = character.houseRules.critical;
  const rollThis = (formula: string, label: string) => void roll({ formula, label, character, online });
  const saveCritical = (rule: CriticalRule) =>
    void updateCharacter(character.id, { houseRules: { ...character.houseRules, critical: rule } });

  return (
    <section className="panel">
      <h2>Ataques</h2>

      <label className="field critical-rule">
        <span>Golpes críticos</span>
        <select value={critical} onChange={(e) => saveCritical(e.target.value as CriticalRule)}>
          <option value="double">Doble de dados (reglas del manual)</option>
          <option value="maxPlusRoll">Un dado al máximo + uno tirado (regla de casa)</option>
        </select>
      </label>

      <ul className="attack-list">
        {weapons.map((item) => {
          const attack = weaponAttack(item.weapon, stats.modifiers, stats.proficiencyBonus, {
            attack: stats.attackBonus,
            damage: stats.damageBonus,
          });
          const useTwoHands = Boolean(twoHanded[item.id] && attack.versatileDamage);
          const damage = useTwoHands ? attack.versatileDamage! : attack.damage;
          const damageLabel = `${item.name} (${damageTypeLabels[item.weapon.damageType]})`;
          const criticalDamage = criticalFormula(damage, critical);
          const abilityMod = stats.modifiers[attack.ability];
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
                  {stats.attackBonus !== 0 && ` · rasgos ${formatModifier(stats.attackBonus)}`}
                </p>
                <p className="hint">
                  Daño: {useTwoHands ? item.weapon.versatile : item.weapon.damage} +{" "}
                  {abilityLabels[attack.ability].short} ({formatModifier(abilityMod)})
                  {item.weapon.damageBonus !== 0 && ` + arma (${formatModifier(item.weapon.damageBonus)})`}
                  {stats.damageBonus !== 0 && ` + rasgos (${formatModifier(stats.damageBonus)})`}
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
                  <button
                    type="button"
                    className="roll-button"
                    onClick={() => rollThis(damage, `Daño de ${damageLabel}`)}
                  >
                    🎲 Daño {damage}
                  </button>
                  <button
                    type="button"
                    className="roll-button"
                    onClick={() => rollThis(criticalDamage, `Crítico de ${damageLabel}`)}
                  >
                    💥 Crítico {criticalDamage}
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
            <p className="hint">
              FUE + competencia · daño fijo: 1 + FUE ({formatModifier(stats.modifiers.str)}), mínimo 1
            </p>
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

      {stats.extraDamage.length > 0 && (
        <div className="extra-damage">
          <h3>Daño extra de tus rasgos</h3>
          <p className="hint">Tíralo y súmalo cuando se cumpla lo que dice el rasgo.</p>
          <div className="attack-actions">
            {stats.extraDamage.map((extra, index) => {
              const type = extra.damageType ? ` de ${damageTypeLabels[extra.damageType]}` : "";
              return (
                <button
                  key={index}
                  type="button"
                  className="roll-button"
                  title={extra.note || undefined}
                  onClick={() => rollThis(extra.dice, `${extra.source}: daño extra${type}`)}
                >
                  ＋ {extra.dice}
                  {type} · {extra.source}
                  {extra.note && ` (${extra.note})`}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {withoutData.length > 0 && (
        <p className="hint">
          {withoutData.map((item) => item.name).join(", ")}: les faltan datos de ataque. Ábrelas en{" "}
          <Link to="../inventario">Inventario</Link> → Editar → "Agregar datos de ataque".
        </p>
      )}

      {weapons.length === 0 && (
        <p className="hint">
          Agrega armas en <Link to="../inventario">Inventario</Link> (hay un catálogo con todas las del SRD).
        </p>
      )}
      <p className="hint">
        Si el personaje está en una mesa, las tiradas se comparten. Estilos de combate como Tiro con arco o Duelo, y el
        ataque con la mano torpe, todavía se suman a mano con el bonificador del arma.
      </p>
    </section>
  );
}
