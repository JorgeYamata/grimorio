import { useEffect, useState } from "react";
import { useCloudState } from "../../cloud/cloudSync";
import type { Recharge, ResourceAction } from "../../content/srd/classFeatures";
import { updateCharacter } from "../../db/characterRepository";
import type { Character } from "../../models/character";
import type { CharacterStats } from "../../rules/characterStats";
import {
  changeResourceUse,
  classResources,
  planResourceAction,
  resourceKey,
  type ResourceStatus,
} from "../../rules/core/classFeatures";
import { roll } from "../dice/diceStore";
import type { ShownRoll } from "../../models/tableRoll";
import type { Ability } from "../../models/character";
import { rollEnemySaves } from "../../cloud/enemySavesApi";
import { getAttackTargetState, selectedTarget, useAttackTarget } from "../combat/attackTarget";
import { describeSaveResults } from "../combat/enemyStats";
import { hasSacredWeapon, turnUndeadExtra } from "../../rules/core/classTraits";
import { abilityLabels } from "../labels";
import { useOnlineStatus } from "../pwa/connection";

const rechargeLabels: Record<Recharge, string> = {
  long: "Vuelve con descanso largo",
  short: "Vuelve con descanso corto o largo",
  shortOne: "El descanso corto devuelve 1; el largo, todos",
};

// Con muchos usos (Imposición de manos, ki, puntos de hechicería) se muestra un contador en vez de casillas.
const MAX_BOXES = 10;
// Tiempo para deshacer un gasto hecho por error. Después, solo un descanso lo recupera.
const UNDO_MS = 15000;

interface LastUse {
  key: string;
  amount: number;
  text: string;
}

interface ClassResourcesPanelProps {
  character: Character;
  stats: CharacterStats;
}

// Recursos de clase con usos limitados: Furia, Oleada de acción, Canalizar divinidad, ki…
// Se gastan con sus botones y solo se recuperan con descansos (o deshaciendo un toque por error al momento).
export default function ClassResourcesPanel({ character, stats }: ClassResourcesPanelProps) {
  const cloud = useCloudState();
  const online = useOnlineStatus() && cloud.userId !== null;
  const [lastUse, setLastUse] = useState<LastUse | null>(null);
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [saveNote, setSaveNote] = useState<{ key: string; text: string } | null>(null);
  const target = useAttackTarget();
  const chosen = target.characterId === character.id ? selectedTarget(character.id) : null;

  useEffect(() => {
    if (!lastUse) return;
    const timer = window.setTimeout(() => setLastUse(null), UNDO_MS);
    return () => window.clearTimeout(timer);
  }, [lastUse]);

  const resources = classResources(character, stats.modifiers, stats.proficiencyBonus);
  if (resources.length === 0) return null;
  const multiclass = new Set(resources.map((status) => status.className)).size > 1;

  const save = (status: ResourceStatus, delta: number) =>
    updateCharacter(character.id, {
      resourcesUsed: changeResourceUse(character.resourcesUsed ?? {}, status, delta),
    });

  function spend(status: ResourceStatus, amount: number, text: string, activates?: { sacredWeapon?: boolean }) {
    if (amount < 1 || amount > status.remaining) return;
    if (status.key === resourceKey("barbarian", "rage")) {
      // Entrar en furia: gasta un uso y deja la hoja "en furia" (daño extra y ventaja en FUE).
      void updateCharacter(character.id, {
        resourcesUsed: changeResourceUse(character.resourcesUsed ?? {}, status, amount),
        combat: { ...character.combat, raging: true },
      });
    } else if (activates?.sacredWeapon) {
      // Arma sagrada: gasta Canalizar divinidad y deja activo el bono de CAR a los ataques.
      void updateCharacter(character.id, {
        resourcesUsed: changeResourceUse(character.resourcesUsed ?? {}, status, amount),
        combat: { ...character.combat, sacredWeapon: true },
      });
    } else {
      void save(status, amount);
    }
    setLastUse({ key: status.key, amount, text });
  }

  function undo(status: ResourceStatus) {
    if (!lastUse || lastUse.key !== status.key) return;
    if (lastUse.text.startsWith("Arma sagrada")) {
      // Deshacer Arma sagrada también la apaga.
      void updateCharacter(character.id, {
        resourcesUsed: changeResourceUse(character.resourcesUsed ?? {}, status, -lastUse.amount),
        combat: { ...character.combat, sacredWeapon: false },
      });
    } else {
      void save(status, -lastUse.amount);
    }
    setLastUse(null);
  }

  function applyAction(status: ResourceStatus, action: ResourceAction) {
    const plan = planResourceAction(action, status, stats.modifiers, stats.proficiencyBonus);
    if (!plan) return;
    const saveText = plan.save
      ? `salvación de ${abilityLabels[plan.save.ability].long} CD ${plan.save.dc}${action.kind === "healingOrDamage" ? " (mitad si la supera)" : ""}`
      : "";
    const parts = [
      plan.die ? `entregas un ${plan.die}` : "",
      plan.formula && action.kind === "healingOrDamage" ? "curación o daño" : "",
      plan.formula && action.kind === "healing" ? "curación" : "",
      saveText,
    ].filter(Boolean);
    const undead = action.special === "turnUndead" ? turnUndeadExtra(character, stats.modifiers.wis) : null;
    if (undead?.note) parts.push(undead.note);
    const text = `${action.label}${parts.length > 0 ? `: ${parts.join(" · ")}` : ""}`;
    spend(status, 1, text, { sacredWeapon: action.special === "sacredWeapon" });
    const formulaRoll = plan.formula ? roll({ formula: plan.formula, label: text, character, online }) : null;
    const undeadRoll = undead?.dice
      ? roll({ formula: undead.dice, label: `${action.label}: daño radiante`, character, online })
      : null;
    if (plan.save) void resolveTargetSave(status, action, plan.save, formulaRoll, undeadRoll);
  }

  // Si elegiste a quién atacas en el combate, la criatura tira su salvación sola en el servidor:
  // le baja el daño (si lo hay) y, si falla, le pone el estado (aturdido, asustado…).
  async function resolveTargetSave(
    status: ResourceStatus,
    action: ResourceAction,
    save: { ability: Ability; dc: number },
    formulaRoll: Promise<ShownRoll | null> | null,
    undeadRoll: Promise<ShownRoll | null> | null,
  ) {
    const target = selectedTarget(character.id);
    if (!online) return;
    if (!target) {
      if (getAttackTargetState().characterId === character.id && getAttackTargetState().options.length > 0) {
        setSaveNote({
          key: status.key,
          text: 'Elige "¿A quién atacas?" en tus Ataques para que la criatura tire su salvación sola.',
        });
      }
      return;
    }
    const short = abilityLabels[save.ability].short;
    if (!target.saves) {
      setSaveNote({
        key: status.key,
        text: `${target.name} no viene del bestiario: pídele a tu DM que tire su salvación de ${short} CD ${save.dc}.`,
      });
      return;
    }
    setSaveNote({ key: status.key, text: `${target.name} tira su salvación de ${short} CD ${save.dc}…` });
    try {
      // El daño: lo que salió en los dados (si el rasgo hace daño a la criatura).
      const rolled = await Promise.all([formulaRoll, undeadRoll]);
      const healingOnly = action.kind === "healing" || action.kind === "die";
      const amount = healingOnly ? 0 : rolled.reduce((sum, item) => sum + (item?.result.total ?? 0), 0);
      const conditions = action.conditions ?? [];
      const results = await rollEnemySaves({
        targets: [{ entryId: target.id, bonus: target.saves[save.ability] }],
        ability: save.ability,
        dc: save.dc,
        label: action.label,
        conditions,
        amount: amount > 0 ? amount : null,
        halfOnSave: Boolean(action.halfOnSave),
        attacker: character.name,
        until:
          action.duration && conditions.length > 0 && getAttackTargetState().myEntryId
            ? { source: getAttackTargetState().myEntryId!, ...action.duration }
            : null,
      });
      const passed = results.some((result) => result.passed);
      const duration =
        conditions.length > 0 && results.some((result) => !result.passed) ? durationNote(action.duration) : "";
      setSaveNote({
        key: status.key,
        text: `${describeSaveResults(results, conditions)}${passed && action.onSaveNote ? ` ${action.onSaveNote}` : ""}${duration}`,
      });
    } catch (saveError) {
      setSaveNote({
        key: status.key,
        text: saveError instanceof Error ? saveError.message : "No se pudo tirar la salvación.",
      });
    }
  }

  return (
    <section className="panel">
      <h2>Recursos de clase</h2>
      <ul className="resource-list">
        {resources.map((status) => {
          const { definition } = status;
          const recharge =
            definition.shortFrom !== undefined && status.classLevel >= definition.shortFrom
              ? rechargeLabels.short
              : rechargeLabels[definition.recharge];
          const actions = (definition.actions ?? [{ label: "Usar" }]).flatMap((action) => {
            if (action.special === "sacredWeapon" && !hasSacredWeapon(character)) return [];
            const plan = planResourceAction(action, status, stats.modifiers, stats.proficiencyBonus);
            return plan ? [{ action, plan }] : [];
          });
          const isPool = status.max > MAX_BOXES;
          const amountText = amounts[status.key] ?? "1";
          const amount = Number(amountText);
          const validAmount = Number.isInteger(amount) && amount >= 1 && amount <= status.remaining;
          const showUndo = lastUse?.key === status.key;

          return (
            <li key={status.key} className="resource-item">
              <div className="resource-head">
                <div>
                  <strong>{definition.name}</strong>
                  {multiclass && <span className="muted"> · {status.className}</span>}
                  <p className="hint">
                    {recharge}
                    {definition.note && ` · ${definition.note}`}
                  </p>
                </div>
                {isPool ? (
                  <span className="resource-count">
                    {status.remaining} / {status.max}
                  </span>
                ) : (
                  <div className="slot-boxes" aria-label={`${status.remaining} de ${status.max} disponibles`}>
                    {Array.from({ length: status.max }, (_, box) => (
                      <span key={box} className={`slot-box ${box < status.remaining ? "available" : ""}`} />
                    ))}
                  </div>
                )}
              </div>

              <div className="resource-actions">
                {actions.map(({ action, plan }) => (
                  <button
                    key={action.label}
                    type="button"
                    className="button small"
                    disabled={status.remaining === 0}
                    title={action.note}
                    onClick={() => applyAction(status, action)}
                  >
                    {action.label}
                    {plan.formula && ` (${plan.formula})`}
                    {plan.die && ` (${plan.die})`}
                    {plan.save && ` · CD ${plan.save.dc}`}
                    {plan.save && chosen && ` → ${chosen.name}`}
                    {action.special === "turnUndead" &&
                      turnUndeadExtra(character, stats.modifiers.wis).dice &&
                      ` + ${turnUndeadExtra(character, stats.modifiers.wis).dice}`}
                  </button>
                ))}
                {isPool && (
                  <span className="resource-spend">
                    <input
                      type="number"
                      min={1}
                      max={status.remaining}
                      inputMode="numeric"
                      aria-label={`Cantidad de ${definition.name} a gastar`}
                      value={amountText}
                      onChange={(event) => setAmounts({ ...amounts, [status.key]: event.target.value })}
                    />
                    <button
                      type="button"
                      className="button small"
                      disabled={!validAmount}
                      onClick={() => spend(status, amount, `Gastaste ${amount} de ${definition.name}`)}
                    >
                      Gastar
                    </button>
                  </span>
                )}
              </div>

              {saveNote?.key === status.key && <p className="attack-outcome resource-save">{saveNote.text}</p>}
              {showUndo && (
                <p className="hint resource-last">
                  {lastUse.text}.{" "}
                  <button type="button" className="link-button" onClick={() => undo(status)}>
                    Deshacer
                  </button>
                </p>
              )}
            </li>
          );
        })}
      </ul>
      <p className="hint">
        ◆ disponible · ◇ gastado. Solo vuelven con los descansos; si tocaste por error, usa "Deshacer" en los siguientes
        15 segundos.
      </p>
    </section>
  );
}

// Cuánto dura el estado que pone el rasgo (se quita solo al pasar los turnos).
function durationNote(duration: ResourceAction["duration"]): string {
  if (!duration) return " Tu DM lo quita en la iniciativa cuando termine.";
  const when = duration.at === "start" ? "al empezar" : "al terminar";
  return duration.rounds === 1
    ? ` Se quita solo ${when} tu siguiente turno.`
    : ` Se quita solo ${when} tu turno dentro de ${duration.rounds} rondas.`;
}
