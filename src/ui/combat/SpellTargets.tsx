import { useState } from "react";
import { playerDamageEnemy } from "../../cloud/initiativeApi";
import { createSaveRequest, playerHealAlly } from "../../cloud/savesApi";
import { updateCharacter } from "../../db/characterRepository";
import type { Character } from "../../models/character";
import { enemyEntries } from "../../models/initiative";
import type { SpellCastPlan } from "../../rules/core/spellEffects";
import { applyHealing } from "../../rules/core/hitPoints";
import { abilityLabels } from "../labels";
import type { LinkedCombat } from "./useLinkedCombat";
import { rollEnemySaves } from "../../cloud/enemySavesApi";
import { CONDITIONS, type ConditionId } from "../../rules/core/conditions";
import { conditionNames } from "../../rules/core/conditionNames";
import { describeSaveResults, useEnemyStats } from "./enemyStats";

interface SpellTargetsProps {
  combat: LinkedCombat;
  character: Character;
  spellName: string;
  plan: SpellCastPlan;
  rolled: number | null; // lo que salió en la tirada de daño o curación
  damageType: string | null; // "fuego"
  conditionHint?: ConditionId | null; // estado que menciona el hechizo ("queda paralizado")
}

// Después de lanzar un hechizo en combate: a quién le cae. Daño a criaturas (directo o pidiendo su salvación
// al DM) o curación a compañeros. Nunca muestra los PG de las criaturas.
export default function SpellTargets({
  combat,
  character,
  spellName,
  plan,
  rolled,
  damageType,
  conditionHint = null,
}: SpellTargetsProps) {
  const healing = plan.amount?.kind === "healing";
  const [selected, setSelected] = useState<string[]>([]);
  const [amount, setAmount] = useState(rolled !== null ? String(rolled) : "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [condition, setCondition] = useState<ConditionId | "">(conditionHint ?? "");
  const stats = useEnemyStats(enemyEntries(combat.entries));

  if (!combat.inCombat) return null;

  // Para curar: tú y tus compañeros (con el nombre de su personaje si ya tiraron iniciativa).
  const allies = combat.members.map((member) => {
    const entry = combat.entries.find((item) => item.user_id === member.user_id);
    const me = member.user_id === combat.userId;
    return { id: member.user_id, name: me ? `${character.name} (tú)` : (entry?.name ?? member.display_name), me };
  });
  const enemies = enemyEntries(combat.entries).map((entry) => ({ id: entry.id, name: entry.name, me: false }));
  const options = healing ? allies : enemies;
  if (options.length === 0) return null;

  const value = Number.parseInt(amount, 10);
  const hasAmount = value > 0;
  const chosen = options.filter((option) => selected.includes(option.id));
  const toggle = (id: string) =>
    setSelected(selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id]);

  async function run(action: () => Promise<string>) {
    setBusy(true);
    setMessage("");
    try {
      setMessage(await action());
      setSelected([]);
    } catch (runError) {
      setMessage(runError instanceof Error ? runError.message : "Algo salió mal.");
    } finally {
      setBusy(false);
    }
  }

  const heal = () =>
    run(async () => {
      for (const ally of chosen) {
        if (ally.me) {
          await updateCharacter(character.id, { combat: applyHealing(character.combat, value) });
        } else {
          await playerHealAlly(combat.table.id, ally.id, value, spellName, character.name);
        }
      }
      return `Curaste ${value} PG a ${chosen.map((ally) => ally.name.replace(" (tú)", "")).join(", ")}.`;
    });

  const damage = () =>
    run(async () => {
      for (const enemy of chosen) await playerDamageEnemy(enemy.id, value, spellName, character.name);
      return `Le hiciste ${value} de daño a ${chosen.map((enemy) => enemy.name).join(", ")}. Tu DM lleva sus PG.`;
    });

  // Las criaturas del bestiario tiran su salvación solas en el servidor; las demás se las pides al DM.
  const askSave = () =>
    run(async () => {
      const known = chosen.filter((enemy) => stats?.get(enemy.id));
      const unknown = chosen.filter((enemy) => !stats?.get(enemy.id));
      const conditions = condition ? [condition] : [];
      const parts: string[] = [];
      if (known.length > 0) {
        const results = await rollEnemySaves({
          targets: known.map((enemy) => ({
            entryId: enemy.id,
            bonus: stats!.get(enemy.id)!.saves[plan.save!.ability],
          })),
          ability: plan.save!.ability,
          dc: plan.save!.dc,
          label: spellName,
          conditions,
          amount: hasAmount ? value : null,
          halfOnSave: plan.save!.halfOnSave,
          attacker: character.name,
        });
        parts.push(describeSaveResults(results, conditions));
      }
      if (unknown.length === 0) return parts.join(" ");
      await createSaveRequest({
        tableId: combat.table.id,
        casterUser: combat.userId,
        casterName: character.name,
        spellName,
        ability: plan.save!.ability,
        dc: plan.save!.dc,
        amount: hasAmount ? value : null,
        damageType,
        halfOnSave: plan.save!.halfOnSave,
        targets: unknown.map((enemy) => ({ entry_id: enemy.id, name: enemy.name })),
      });
      parts.push(
        `${unknown.map((enemy) => enemy.name).join(", ")} no ${unknown.length === 1 ? "viene" : "vienen"} del bestiario: tu DM tira ${unknown.length === 1 ? "su salvación" : "sus salvaciones"} y te llega el resultado aquí.`,
      );
      return parts.join(" ");
    });

  const saveText = plan.save ? `${abilityLabels[plan.save.ability].short} CD ${plan.save.dc}` : "";

  return (
    <div className="spell-targets">
      <h4>{healing ? "¿A quién curas?" : "¿A quién le cae?"}</h4>
      <div className="spell-target-options">
        {options.map((option) => (
          <label key={option.id} className="checkbox">
            <input type="checkbox" checked={selected.includes(option.id)} onChange={() => toggle(option.id)} />
            {option.name}
          </label>
        ))}
      </div>
      {(plan.amount || !plan.save) && (
        <label className="field spell-target-amount">
          <span>{healing ? "PG que cura" : "Daño"}</span>
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={999}
            value={amount}
            placeholder="Tira primero"
            onChange={(event) => setAmount(event.target.value)}
          />
        </label>
      )}
      {!healing && plan.save && (
        <label className="field spell-target-amount">
          <span>Si falla, queda</span>
          <select value={condition} onChange={(event) => setCondition(event.target.value as ConditionId | "")}>
            <option value="">Sin estado</option>
            {CONDITIONS.map((id) => (
              <option key={id} value={id}>
                {conditionNames[id]}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="form-actions">
        {healing && (
          <button
            type="button"
            className="button button-primary"
            disabled={busy || chosen.length === 0 || !hasAmount}
            onClick={() => void heal()}
          >
            Curar {hasAmount ? `${value} PG` : ""}
          </button>
        )}
        {!healing && plan.save && (
          <button
            type="button"
            className="button button-primary"
            disabled={busy || chosen.length === 0 || (Boolean(plan.amount) && !hasAmount)}
            onClick={() => void askSave()}
          >
            Tirar salvación de {saveText}
          </button>
        )}
        {!healing && !plan.save && (
          <button
            type="button"
            className="button button-primary"
            disabled={busy || chosen.length === 0 || !hasAmount}
            onClick={() => void damage()}
          >
            Aplicar {hasAmount ? value : ""} de daño
          </button>
        )}
      </div>
      {!healing && plan.save && (
        <p className="hint">
          Cada criatura del bestiario tira su salvación sola (todos ven el dado); las que agregó tu DM a mano se las
          pides a él
          {plan.save.halfOnSave ? "; las que la superen reciben la mitad" : "; las que la superen no reciben daño"}.
        </p>
      )}
      {message && <p className="hint spell-target-message">{message}</p>}
    </div>
  );
}
