import { describe, expect, it } from "vitest";
import { defaultSpellcasting } from "./character";
import { addSpell, castSpell, longRestSpells, removeSpell, setSpellStatus, shortRestSpells } from "./spellbook";

const totals = { slots: [4, 3, 2, 0, 0, 0, 0, 0, 0], pact: { count: 0, level: 0 } };
const bless = { id: "bless", level: 1, concentration: true };
const fireBolt = { id: "fire-bolt", level: 0, concentration: false };
const fireball = { id: "fireball", level: 3, concentration: false };

describe("lista de hechizos", () => {
  it("agrega sin duplicar y cambia el estado", () => {
    let spellcasting = addSpell(defaultSpellcasting(), "bless");
    spellcasting = addSpell(spellcasting, "bless");
    expect(spellcasting.spells).toEqual([{ spellId: "bless", status: "known" }]);
    expect(setSpellStatus(spellcasting, "bless", "prepared").spells[0].status).toBe("prepared");
  });

  it("quitar un hechizo termina su concentración", () => {
    const concentrating = { ...addSpell(defaultSpellcasting(), "bless"), concentration: "bless" };
    const result = removeSpell(concentrating, "bless");
    expect(result.spells).toEqual([]);
    expect(result.concentration).toBeNull();
  });
});

describe("castSpell", () => {
  it("gasta el espacio elegido, aunque sea de nivel mayor, e inicia la concentración", () => {
    const result = castSpell(defaultSpellcasting(), bless, 2, totals);
    expect(result.slotsUsed).toEqual([0, 1, 0, 0, 0, 0, 0, 0, 0]);
    expect(result.concentration).toBe("bless");
  });

  it("los trucos no gastan espacios", () => {
    expect(castSpell(defaultSpellcasting(), fireBolt, null, totals).slotsUsed).toEqual(
      defaultSpellcasting().slotsUsed,
    );
  });

  it("no permite usar un espacio menor al nivel del hechizo ni uno agotado", () => {
    expect(() => castSpell(defaultSpellcasting(), fireball, 2, totals)).toThrow();

    const noThirdLevelLeft = { ...defaultSpellcasting(), slotsUsed: [0, 0, 2, 0, 0, 0, 0, 0, 0] };
    expect(() => castSpell(noThirdLevelLeft, fireball, 3, totals)).toThrow();
  });

  it("puede usar un espacio de pacto si es de nivel suficiente", () => {
    const warlock = { slots: [0, 0, 0, 0, 0, 0, 0, 0, 0], pact: { count: 2, level: 3 } };
    expect(castSpell(defaultSpellcasting(), bless, "pact", warlock).pactSlotsUsed).toBe(1);
  });
});

describe("descansos", () => {
  it("el descanso largo recupera todo y el corto solo los espacios de pacto", () => {
    const tired = {
      ...defaultSpellcasting(),
      slotsUsed: [2, 1, 0, 0, 0, 0, 0, 0, 0],
      pactSlotsUsed: 2,
      concentration: "bless",
    };

    expect(longRestSpells(tired)).toMatchObject({
      slotsUsed: [0, 0, 0, 0, 0, 0, 0, 0, 0],
      pactSlotsUsed: 0,
      concentration: null,
    });

    const short = shortRestSpells(tired);
    expect(short.pactSlotsUsed).toBe(0);
    expect(short.slotsUsed).toEqual([2, 1, 0, 0, 0, 0, 0, 0, 0]);
  });
});