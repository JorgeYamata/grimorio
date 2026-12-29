import { useEffect, useMemo, useState } from "react";
import { useCloudState } from "../../cloud/cloudSync";
import type { Monster } from "../../content/srd/monsters";
import { updateCharacter } from "../../db/characterRepository";
import type { Character } from "../../models/character";
import type { CharacterStats } from "../../rules/characterStats";
import { classLevel } from "../../rules/core/classCombat";
import { changeResourceUse, classResources, resourceKey } from "../../rules/core/classFeatures";
import { applyDamage } from "../../rules/core/hitPoints";
import { canWildShapeInto, damageWildShape, wildShapeLimits } from "../../rules/core/wildShape";
import { roll } from "../dice/diceStore";
import { useOnlineStatus } from "../pwa/connection";
import { D4Icon } from "../dice/D4Icon";

type MonstersModule = typeof import("../../content/srd/monsters");

// Forma salvaje: eliges una bestia del bestiario, gasta un uso y muestra sus ataques listos para tirar.
// 2014: la bestia tiene sus propios PG (el daño que sobra pasa a los tuyos). 2024: PG temporales = nivel de druida.
export default function WildShapePanel({ character, stats }: { character: Character; stats: CharacterStats }) {
  const cloud = useCloudState();
  const online = useOnlineStatus() && cloud.userId !== null;
  const limits = wildShapeLimits(character);
  const [bestiary, setBestiary] = useState<MonstersModule | null>(null);
  const [choice, setChoice] = useState("");
  const [amount, setAmount] = useState("");

  const isDruid = limits !== null;
  const maxCr = limits?.maxCr ?? 0;
  const fly = limits?.fly ?? false;
  const swim = limits?.swim ?? false;

  useEffect(() => {
    if (!isDruid) return;
    let alive = true;
    void import("../../content/srd/monsters").then((module) => alive && setBestiary(module));
    return () => {
      alive = false;
    };
  }, [isDruid]);

  const beasts = useMemo(
    () =>
      bestiary && isDruid
        ? bestiary.SRD_MONSTERS.filter((monster) =>
            canWildShapeInto(monster, character.edition, { maxCr, fly, swim }),
          ).sort((a, b) => a.crValue - b.crValue || a.name.localeCompare(b.name, "es"))
        : [],
    [bestiary, isDruid, maxCr, fly, swim, character.edition],
  );

  if (!limits) return null;
  const uses = classResources(character, stats.modifiers, stats.proficiencyBonus).find(
    (status) => status.key === resourceKey("druid", "wildShape"),
  );
  const form = character.combat.wildShape;
  const monster: Monster | undefined = form
    ? bestiary?.SRD_MONSTERS.find((item) => item.id === form.monsterId)
    : undefined;
  const v2024 = character.edition === "2024";

  function transform() {
    const beast = beasts.find((item) => item.id === choice);
    if (!beast || !uses || uses.remaining === 0) return;
    const druid = classLevel(character, "druid");
    void updateCharacter(character.id, {
      resourcesUsed: changeResourceUse(character.resourcesUsed ?? {}, uses, 1),
      combat: {
        ...character.combat,
        // 2024: PG temporales igual a tu nivel de druida (si ya tenías más, se quedan los tuyos).
        hpTemp: v2024 ? Math.max(character.combat.hpTemp, druid) : character.combat.hpTemp,
        wildShape: { monsterId: beast.id, name: beast.name, hp: v2024 ? 0 : beast.hp, hpMax: v2024 ? 0 : beast.hp },
      },
    });
    setChoice("");
  }

  const revert = () => void updateCharacter(character.id, { combat: { ...character.combat, wildShape: null } });

  // 2014: el daño va primero a los PG de la bestia.
  function hurtForm() {
    const value = Number(amount);
    if (!form || !Number.isInteger(value) || value <= 0) return;
    const result = damageWildShape(form, value);
    const combat = result.reverted
      ? { ...applyDamage(character.combat, result.overflow), wildShape: null }
      : { ...character.combat, wildShape: { ...form, hp: result.formHp } };
    void updateCharacter(character.id, { combat });
    setAmount("");
  }

  return (
    <section className="panel">
      <h2>Forma salvaje</h2>
      {form ? (
        <>
          <p>
            Eres <strong>{form.name}</strong>
            {monster && ` · CA ${monster.ac} · ${monster.speed}`}
          </p>
          {!v2024 && (
            <div className="add-item">
              <span>
                PG de la bestia: <strong>{form.hp}</strong> / {form.hpMax}
              </span>
              <input
                type="number"
                min={1}
                inputMode="numeric"
                value={amount}
                aria-label="Daño a la forma salvaje"
                placeholder="Daño"
                onChange={(e) => setAmount(e.target.value)}
              />
              <button type="button" className="button small" onClick={hurtForm}>
                Recibir daño
              </button>
            </div>
          )}
          {monster && (
            <p className="hint">
              FUE {monster.abilities[0]} · DES {monster.abilities[1]} · CON {monster.abilities[2]} (tus INT, SAB y CAR
              se quedan)
            </p>
          )}
          <ul className="attack-list">
            {(monster?.actions ?? []).map((action) => {
              const rolls = bestiary?.actionRolls(action.text) ?? [];
              return (
                <li key={action.name} className="attack-item">
                  <div className="attack-name">
                    <strong>{action.name}</strong>
                    <p className="hint">{action.text}</p>
                  </div>
                  <div className="attack-actions">
                    {rolls.map((item) => (
                      <button
                        key={item.formula + item.label}
                        type="button"
                        className="roll-button"
                        onClick={() =>
                          void roll({
                            formula: item.formula,
                            label: `${form.name}: ${action.name} (${item.kind === "attack" ? "ataque" : item.label})`,
                            character,
                            online,
                          })
                        }
                      >
                        <D4Icon size="1.05em" className="roll-icon" />{" "}
                        {item.kind === "attack" ? `Ataque ${item.label}` : item.label}
                      </button>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
          <button type="button" className="button small" onClick={revert}>
            Volver a tu forma
          </button>
        </>
      ) : (
        <>
          <p className="hint">
            Hasta VD {limits.maxCr === 0.25 ? "1/4" : limits.maxCr === 0.5 ? "1/2" : "1"}
            {!limits.fly && ", sin velocidad de vuelo"}
            {!limits.swim && " ni de nado"}. Usos: {uses?.remaining ?? 0} de {uses?.max ?? 0}.
            {v2024 && ` Al transformarte ganas ${classLevel(character, "druid")} PG temporales.`}
          </p>
          <div className="add-item">
            <select value={choice} aria-label="Bestia" onChange={(e) => setChoice(e.target.value)}>
              <option value="">{bestiary ? "Elige una bestia…" : "Cargando el bestiario…"}</option>
              {beasts.map((beast) => (
                <option key={beast.id} value={beast.id}>
                  {beast.name} · VD {beast.cr} · CA {beast.ac} · {beast.hp} PG
                </option>
              ))}
            </select>
            <button
              type="button"
              className="button"
              disabled={!choice || !uses || uses.remaining === 0}
              onClick={transform}
            >
              Transformarte
            </button>
          </div>
        </>
      )}
    </section>
  );
}
