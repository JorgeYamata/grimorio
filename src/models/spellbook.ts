import type { Character, SpellStatus } from "./character";
import type { Spell } from "./spell";

type Spellcasting = Character["spellcasting"];

// Con qué espacio se lanza: un nivel (1–9) o un espacio de pacto del brujo.
export type SlotChoice = number | "pact";

export interface SlotTotals {
  slots: number[]; // espacios totales por nivel (posición 0 = nivel 1)
  pact: { count: number; level: number };
}

export function addSpell(spellcasting: Spellcasting, spellId: string, status: SpellStatus = "known"): Spellcasting {
  if (spellcasting.spells.some((entry) => entry.spellId === spellId)) return spellcasting;
  return { ...spellcasting, spells: [...spellcasting.spells, { spellId, status }] };
}

// Quitar un hechizo también termina su concentración, si estaba activa.
export function removeSpell(spellcasting: Spellcasting, spellId: string): Spellcasting {
  return {
    ...spellcasting,
    spells: spellcasting.spells.filter((entry) => entry.spellId !== spellId),
    concentration: spellcasting.concentration === spellId ? null : spellcasting.concentration,
  };
}

export function setSpellStatus(spellcasting: Spellcasting, spellId: string, status: SpellStatus): Spellcasting {
  return {
    ...spellcasting,
    spells: spellcasting.spells.map((entry) => (entry.spellId === spellId ? { ...entry, status } : entry)),
  };
}

function withSlotsUsed(spellcasting: Spellcasting, level: number, used: number): Spellcasting {
  return {
    ...spellcasting,
    slotsUsed: spellcasting.slotsUsed.map((value, index) => (index === level - 1 ? used : value)),
  };
}

export function spendSlot(spellcasting: Spellcasting, level: number, total: number): Spellcasting {
  const used = spellcasting.slotsUsed[level - 1];
  if (used >= total) throw new Error(`No quedan espacios de nivel ${level}.`);
  return withSlotsUsed(spellcasting, level, used + 1);
}

export function restoreSlot(spellcasting: Spellcasting, level: number): Spellcasting {
  return withSlotsUsed(spellcasting, level, Math.max(0, spellcasting.slotsUsed[level - 1] - 1));
}

export function spendPactSlot(spellcasting: Spellcasting, count: number): Spellcasting {
  if (spellcasting.pactSlotsUsed >= count) throw new Error("No quedan espacios de pacto.");
  return { ...spellcasting, pactSlotsUsed: spellcasting.pactSlotsUsed + 1 };
}

export function restorePactSlot(spellcasting: Spellcasting): Spellcasting {
  return { ...spellcasting, pactSlotsUsed: Math.max(0, spellcasting.pactSlotsUsed - 1) };
}

export function setConcentration(spellcasting: Spellcasting, spellId: string | null): Spellcasting {
  return { ...spellcasting, concentration: spellId };
}

// Lanza un hechizo: gasta el espacio elegido (los trucos no gastan nada) y,
// si requiere concentración, la inicia. Concentrarse en algo nuevo termina la anterior.
export function castSpell(
  spellcasting: Spellcasting,
  spell: Pick<Spell, "id" | "level" | "concentration">,
  choice: SlotChoice | null,
  totals: SlotTotals,
): Spellcasting {
  let next = spellcasting;

  if (spell.level > 0) {
    if (choice === null) throw new Error("Elige con qué espacio lanzar el hechizo.");

    if (choice === "pact") {
      if (totals.pact.level < spell.level) {
        throw new Error(
          `Tus espacios de pacto son de nivel ${totals.pact.level}; el hechizo necesita nivel ${spell.level}.`,
        );
      }
      next = spendPactSlot(next, totals.pact.count);
    } else {
      if (choice < spell.level) {
        throw new Error(`Un hechizo de nivel ${spell.level} necesita un espacio de nivel ${spell.level} o mayor.`);
      }
      next = spendSlot(next, choice, totals.slots[choice - 1] ?? 0);
    }
  }

  return spell.concentration ? setConcentration(next, spell.id) : next;
}

// Descanso largo: todos los espacios vuelven y termina la concentración.
export function longRestSpells(spellcasting: Spellcasting): Spellcasting {
  return {
    ...spellcasting,
    slotsUsed: spellcasting.slotsUsed.map(() => 0),
    pactSlotsUsed: 0,
    concentration: null,
  };
}

// Descanso corto: solo vuelven los espacios de pacto del brujo.
export function shortRestSpells(spellcasting: Spellcasting): Spellcasting {
  return { ...spellcasting, pactSlotsUsed: 0 };
}