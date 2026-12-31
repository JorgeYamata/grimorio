import { useState } from "react";
import { useCloudState } from "../../cloud/cloudSync";
import type { Character } from "../../models/character";
import type { Spell, SpellEffect } from "../../models/spell";
import type { CharacterStats } from "../../rules/characterStats";
import { d20Formula } from "../../rules/dice";
import { casterClassFor, planSpellCast } from "../../rules/core/spellEffects";
import { spellDamageBonus } from "../../rules/core/casterCombat";
import SpellTargets from "../combat/SpellTargets";
import { useLinkedCombat } from "../combat/useLinkedCombat";
import { adviceFor, chosenMode, labelWithAdvice } from "../dice/advice";
import { roll, useDice } from "../dice/diceStore";
import { abilityLabels, damageTypeLabels, formatModifier } from "../labels";
import { useOnlineStatus } from "../pwa/connection";
import { noteAttackRoll, noteDamageRoll, targetSuffix } from "../combat/attackTarget";
import AttackTargetPicker from "../combat/AttackTargetPicker";
import { conditionFromText } from "../../models/saves";
import { D4Icon } from "../dice/D4Icon";

interface SpellCastPanelProps {
  spell: Spell;
  effect: SpellEffect;
  castLevel: number; // 0 para trucos
  character: Character;
  stats: CharacterStats;
}

// Tiradas de un hechizo recién lanzado: ataque o CD, daño o curación (ya escalados) y crítico.
export default function SpellCastPanel({ spell, effect, castLevel, character, stats }: SpellCastPanelProps) {
  const cloud = useCloudState();
  const online = useOnlineStatus() && cloud.userId !== null;
  const combat = useLinkedCombat(character); // si el personaje está en un combate de su mesa
  const [rolled, setRolled] = useState<{ id: number; total: number } | null>(null);
  const trayMode = useDice().mode; // si eligió ventaja a mano en la bandeja, manda esa
  const casterClass = casterClassFor(spell, stats.spellcasting.classes, character.classes);

  if (!casterClass) {
    return (
      <p className="hint">
        Para calcular las tiradas, elige la característica para conjuros de tu clase en la pestaña Datos.
      </p>
    );
  }

  const traits = spellDamageBonus(character, spell, effect, stats.modifiers); // Explosión agonizante, etc.
  const plan = planSpellCast(
    spell,
    effect,
    castLevel,
    stats.level,
    {
      ability: casterClass.ability,
      modifier: stats.modifiers[casterClass.ability],
      attackBonus: casterClass.attackBonus,
      saveDc: casterClass.saveDc,
      perInstanceBonus: traits.perInstance,
      flatBonus: traits.flat,
    },
    character.houseRules.critical,
  );

  const levelText = plan.castLevel === 0 ? "truco" : `nivel ${plan.castLevel}`;
  const saveText = plan.save
    ? `salvación de ${abilityLabels[plan.save.ability].long} CD ${plan.save.dc}${plan.save.halfOnSave ? " (mitad si la supera)" : ""}`
    : "";
  const amountText = plan.amount
    ? plan.amount.kind === "healing"
      ? "curación"
      : `daño${plan.amount.damageType ? ` de ${damageTypeLabels[plan.amount.damageType]}` : ""}`
    : "";
  const rollThis = (formula: string, what: string, keep = false) =>
    void roll({
      formula,
      label: `${spell.name} (${levelText}): ${what}`,
      character,
      online,
    }).then((result) => {
      // El daño o la curación que salió se propone para aplicarlo a los objetivos.
      if (keep && result) setRolled({ id: Date.now(), total: result.result.total });
      // Daño de un hechizo de ataque: si impactó a tu objetivo, la bandeja ofrece aplicarlo.
      if (keep && result && plan.attackBonus !== null && plan.amount?.kind !== "healing")
        noteDamageRoll(character.id, result, what.startsWith("crítico"));
    });

  return (
    <div className="cast-panel">
      <p>
        <strong>{plan.castLevel === 0 ? "Truco lanzado" : `Lanzado a nivel ${plan.castLevel}`}</strong>
        {plan.save && (
          <>
            {" · "}El objetivo hace una <strong>{saveText}</strong>
          </>
        )}
      </p>

      {plan.attackBonus !== null && <AttackTargetPicker characterId={character.id} />}
      <div className="attack-actions">
        {plan.attackBonus !== null && (
          <button
            type="button"
            className="roll-button"
            onClick={() => {
              const advice = adviceFor(character, { kind: "attack" });
              void roll({
                formula: d20Formula(plan.attackBonus! + advice.penalty),
                label: labelWithAdvice(`${spell.name} (${levelText}): ataque`, advice) + targetSuffix(character.id),
                character,
                online,
                mode: chosenMode(trayMode, advice),
              }).then((result) => {
                if (result) noteAttackRoll(character.id, result); // ¿impacta a tu objetivo?
              });
            }}
          >
            <D4Icon size="1.05em" className="roll-icon" /> Ataque {formatModifier(plan.attackBonus)}
          </button>
        )}
        {plan.amount && (
          <button
            type="button"
            className="roll-button"
            onClick={() => rollThis(plan.amount!.formula, saveText ? `${amountText} · ${saveText}` : amountText, true)}
          >
            {plan.amount.kind === "healing" ? (
              "💚 Curación"
            ) : (
              <>
                <D4Icon size="1.05em" className="roll-icon" /> Daño
              </>
            )}{" "}
            {plan.amount.formula}
          </button>
        )}
        {plan.critical && (
          <button
            type="button"
            className="roll-button"
            onClick={() => rollThis(plan.critical!, `crítico, ${amountText}`, true)}
          >
            💥 Crítico {plan.critical}
          </button>
        )}
      </div>

      {plan.amount && traits.notes.length > 0 && <p className="hint">Tus rasgos: {traits.notes.join(" · ")}.</p>}
      {plan.amount && plan.amount.instances > 1 && (
        <p className="hint">
          {plan.amount.instances} rayos o dardos de {plan.amount.perInstance} cada uno. Puedes repartirlos entre varios
          objetivos; el botón tira todos juntos.
        </p>
      )}
      {plan.amount?.kind === "damage" && plan.attackBonus !== null && (
        <p className="hint">Tira el daño solo si el ataque impacta; con un 20 natural usa Crítico.</p>
      )}
      {plan.save && !plan.amount && !combat?.inCombat && (
        <p className="hint">No tiene daño: dile al DM la CD para que el objetivo haga su salvación.</p>
      )}
      {combat && (plan.amount || plan.save) && (
        <SpellTargets
          key={rolled?.id ?? 0}
          combat={combat}
          character={character}
          spellName={spell.name}
          conditionHint={plan.save ? conditionFromText(spell.description ?? "") : null}
          plan={plan}
          rolled={rolled?.total ?? null}
          damageType={plan.amount?.damageType ? damageTypeLabels[plan.amount.damageType] : null}
        />
      )}
    </div>
  );
}
