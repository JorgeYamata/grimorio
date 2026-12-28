import { useState } from "react";
import { updateCharacter } from "../../db/characterRepository";
import type { Character } from "../../models/character";
import type { SlotTotals } from "../../models/spellbook";
import type { CharacterStats } from "../../rules/characterStats";
import { changeResourceUse, classResources } from "../../rules/core/classFeatures";
import {
  arcaneRecoveryBudget,
  classLevelOf,
  convertSlotToPoints,
  createSlotWithPoints,
  FONT_OF_MAGIC_COSTS,
  magicalCunningAmount,
  recoverPactSlots,
  recoverSlots,
  validateArcaneRecovery,
} from "../../rules/core/slotRecovery";

interface SlotRecoveryPanelProps {
  character: Character;
  stats: CharacterStats;
  totals: SlotTotals;
}

// Rasgos que devuelven o crean espacios fuera de los descansos: Recuperación arcana, Fuente de magia,
// Astucia mágica y Maestro sobrenatural. Es la única forma de recuperar espacios sin descansar.
export default function SlotRecoveryPanel({ character, stats, totals }: SlotRecoveryPanelProps) {
  const [arcane, setArcane] = useState<Record<number, number>>({});
  const [createLevel, setCreateLevel] = useState(1);
  const [convertLevel, setConvertLevel] = useState(1);
  const [message, setMessage] = useState("");

  const { spellcasting } = character;
  const resourcesUsed = character.resourcesUsed ?? {};
  const resources = classResources(character, stats.modifiers, stats.proficiencyBonus);
  const find = (key: string) => resources.find((status) => status.key === key);

  const arcaneRecovery = find("wizard:arcaneRecovery");
  const sorceryPoints = find("sorcerer:sorceryPoints");
  const magicalCunning = find("warlock:magicalCunning");
  const eldritchMaster = find("warlock:eldritchMaster");

  const usedLowSlots = [1, 2, 3, 4, 5].filter((level) => (spellcasting.slotsUsed[level - 1] ?? 0) > 0);
  const showArcane = arcaneRecovery && arcaneRecovery.remaining > 0 && usedLowSlots.length > 0;
  const showSorcery = sorceryPoints !== undefined;
  const pactMissing = spellcasting.pactSlotsUsed > 0;
  const showCunning = magicalCunning && magicalCunning.remaining > 0 && pactMissing;
  const showMaster = eldritchMaster && eldritchMaster.remaining > 0 && pactMissing;
  if (!showArcane && !showSorcery && !showCunning && !showMaster) return null;

  async function apply(change: () => Partial<Pick<Character, "spellcasting" | "resourcesUsed">>, done: string) {
    try {
      const changes = change();
      await updateCharacter(character.id, changes);
      setMessage(done);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudo hacer el cambio.");
    }
  }

  function applyArcaneRecovery() {
    if (!arcaneRecovery) return;
    const levels = Object.entries(arcane).flatMap(([level, count]) => Array<number>(count).fill(Number(level)));
    const problem = validateArcaneRecovery(levels, classLevelOf(character, "wizard"), spellcasting.slotsUsed);
    if (problem) return setMessage(problem);
    setArcane({});
    void apply(
      () => ({
        spellcasting: recoverSlots(spellcasting, levels),
        resourcesUsed: changeResourceUse(resourcesUsed, arcaneRecovery, 1),
      }),
      "Recuperación arcana usada.",
    );
  }

  const sorcery = sorceryPoints ? { max: sorceryPoints.max, used: sorceryPoints.used } : null;
  const slotLevels = totals.slots.flatMap((total, index) => (total > 0 ? [index + 1] : []));
  const createLevels = slotLevels.filter((level) => level <= 5);
  const pactRecover = magicalCunningAmount(totals.pact.count, classLevelOf(character, "warlock"));

  return (
    <div className="slot-recovery">
      <h3>Recuperar espacios con rasgos</h3>

      {showArcane && arcaneRecovery && (
        <div className="slot-recovery-item">
          <strong>Recuperación arcana</strong>
          <p className="hint">
            Tras un descanso corto: recupera espacios que sumen hasta{" "}
            {arcaneRecoveryBudget(classLevelOf(character, "wizard"))} niveles (ninguno de nivel 6 o más).
          </p>
          <div className="slot-recovery-row">
            {usedLowSlots.map((level) => (
              <label key={level} className="field compact">
                <span>Nivel {level}</span>
                <select
                  value={arcane[level] ?? 0}
                  onChange={(event) => setArcane({ ...arcane, [level]: Number(event.target.value) })}
                >
                  {Array.from({ length: (spellcasting.slotsUsed[level - 1] ?? 0) + 1 }, (_, count) => (
                    <option key={count} value={count}>
                      {count}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <button type="button" className="button small" onClick={applyArcaneRecovery}>
              Recuperar
            </button>
          </div>
        </div>
      )}

      {showSorcery && sorcery && sorceryPoints && (
        <div className="slot-recovery-item">
          <strong>Fuente de magia</strong>
          <span className="muted">
            {" "}
            · {sorceryPoints.remaining} / {sorceryPoints.max} puntos
          </span>
          {createLevels.length > 0 && (
            <div className="slot-recovery-row">
              <select
                aria-label="Nivel del espacio a crear"
                value={createLevel}
                onChange={(event) => setCreateLevel(Number(event.target.value))}
              >
                {createLevels.map((level) => (
                  <option key={level} value={level}>
                    Nivel {level} ({FONT_OF_MAGIC_COSTS[level]} puntos)
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="button small"
                onClick={() =>
                  void apply(
                    () => createSlotWithPoints(spellcasting, resourcesUsed, sorcery, createLevel),
                    `Creaste un espacio de nivel ${createLevel}.`,
                  )
                }
              >
                Crear espacio
              </button>
            </div>
          )}
          {slotLevels.length > 0 && (
            <div className="slot-recovery-row">
              <select
                aria-label="Nivel del espacio a convertir"
                value={convertLevel}
                onChange={(event) => setConvertLevel(Number(event.target.value))}
              >
                {slotLevels.map((level) => (
                  <option key={level} value={level}>
                    Espacio de nivel {level} → {level} puntos
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="button small"
                onClick={() =>
                  void apply(
                    () =>
                      convertSlotToPoints(
                        spellcasting,
                        resourcesUsed,
                        sorcery,
                        convertLevel,
                        totals.slots[convertLevel - 1] ?? 0,
                      ),
                    `Convertiste un espacio de nivel ${convertLevel} en puntos.`,
                  )
                }
              >
                Convertir en puntos
              </button>
            </div>
          )}
        </div>
      )}

      {showCunning && magicalCunning && (
        <div className="slot-recovery-item">
          <button
            type="button"
            className="button small"
            onClick={() =>
              void apply(
                () => ({
                  spellcasting: recoverPactSlots(spellcasting, pactRecover),
                  resourcesUsed: changeResourceUse(resourcesUsed, magicalCunning, 1),
                }),
                "Astucia mágica usada.",
              )
            }
          >
            Astucia mágica: recuperar {pactRecover} {pactRecover === 1 ? "espacio" : "espacios"} de pacto
          </button>
        </div>
      )}

      {showMaster && eldritchMaster && (
        <div className="slot-recovery-item">
          <button
            type="button"
            className="button small"
            onClick={() =>
              void apply(
                () => ({
                  spellcasting: recoverPactSlots(spellcasting, totals.pact.count),
                  resourcesUsed: changeResourceUse(resourcesUsed, eldritchMaster, 1),
                }),
                "Maestro sobrenatural usado.",
              )
            }
          >
            Maestro sobrenatural: recuperar todos los espacios de pacto
          </button>
        </div>
      )}

      {message && <p className="hint">{message}</p>}
    </div>
  );
}
