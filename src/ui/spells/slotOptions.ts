import type { Spell } from "../../models/spell";
import type { SlotTotals } from "../../models/spellbook";

// Opciones de espacio para lanzar un hechizo: niveles iguales o mayores con espacios libres, y el pacto.
export function slotOptions(spell: Spell, totals: SlotTotals, slotsUsed: number[], pactSlotsUsed: number) {
  const options: { value: string; label: string }[] = [];
  if (spell.level === 0) return options;

  for (let level = spell.level; level <= 9; level++) {
    const remaining = (totals.slots[level - 1] ?? 0) - (slotsUsed[level - 1] ?? 0);
    if (remaining > 0)
      options.push({
        value: String(level),
        label: `Nivel ${level} (quedan ${remaining})`,
      });
  }

  const pactRemaining = totals.pact.count - pactSlotsUsed;
  if (totals.pact.count > 0 && totals.pact.level >= spell.level && pactRemaining > 0) {
    options.push({
      value: "pact",
      label: `Pacto, nivel ${totals.pact.level} (quedan ${pactRemaining})`,
    });
  }

  return options;
}
