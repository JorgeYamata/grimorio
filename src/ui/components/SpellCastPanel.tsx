import { useCloudState } from "../../cloud/cloudSync";
import type { Character } from "../../models/character";
import type { Spell, SpellEffect } from "../../models/spell";
import type { CharacterStats } from "../../rules/characterStats";
import { d20Formula } from "../../rules/dice";
import { casterClassFor, planSpellCast } from "../../rules/core/spellEffects";
import { roll } from "../dice/diceStore";
import { abilityLabels, damageTypeLabels, formatModifier } from "../labels";
import { useOnlineStatus } from "../pwa/connection";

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
  const casterClass = casterClassFor(spell, stats.spellcasting.classes, character.classes);

  if (!casterClass) {
    return (
      <p className="hint">
        Para calcular las tiradas, elige la característica para conjuros de tu clase en la pestaña Datos.
      </p>
    );
  }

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
  const rollThis = (formula: string, what: string) =>
    void roll({
      formula,
      label: `${spell.name} (${levelText}): ${what}`,
      character,
      online,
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

      <div className="attack-actions">
        {plan.attackBonus !== null && (
          <button
            type="button"
            className="roll-button"
            onClick={() => rollThis(d20Formula(plan.attackBonus!), "ataque")}
          >
            🎲 Ataque {formatModifier(plan.attackBonus)}
          </button>
        )}
        {plan.amount && (
          <button
            type="button"
            className="roll-button"
            onClick={() => rollThis(plan.amount!.formula, saveText ? `${amountText} · ${saveText}` : amountText)}
          >
            {plan.amount.kind === "healing" ? "💚 Curación" : "🎲 Daño"} {plan.amount.formula}
          </button>
        )}
        {plan.critical && (
          <button
            type="button"
            className="roll-button"
            onClick={() => rollThis(plan.critical!, `crítico, ${amountText}`)}
          >
            💥 Crítico {plan.critical}
          </button>
        )}
      </div>

      {plan.amount && plan.amount.instances > 1 && (
        <p className="hint">
          {plan.amount.instances} rayos o dardos de {plan.amount.perInstance} cada uno. Puedes repartirlos entre varios
          objetivos; el botón tira todos juntos.
        </p>
      )}
      {plan.amount?.kind === "damage" && plan.attackBonus !== null && (
        <p className="hint">Tira el daño solo si el ataque impacta; con un 20 natural usa Crítico.</p>
      )}
      {plan.save && !plan.amount && (
        <p className="hint">No tiene daño: dile al DM la CD para que el objetivo haga su salvación.</p>
      )}
    </div>
  );
}
