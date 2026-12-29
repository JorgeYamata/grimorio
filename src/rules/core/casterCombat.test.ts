import { describe, expect, it } from "vitest";
import type { Character } from "../../models/character";
import type { SpellEffect } from "../../models/spell";
import { casterWeaponExtras, classChoicesFor, spellDamageBonus } from "./casterCombat";
import { planSpellCast } from "./spellEffects";

type Source = Pick<Character, "classes" | "edition"> & {
  classChoices?: Record<string, string>;
  spellcasting?: { concentration: string | null };
};

const make = (edition: "2014" | "2024", classes: [string, number, string?][], extra: Partial<Source> = {}): Source => ({
  edition,
  classes: classes.map(([classId, level, subclass = ""]) => ({
    name: classId,
    classId,
    level,
    subclass,
    hitDie: 8 as const,
    casterType: "full" as const,
    spellAbility: "cha" as const,
  })),
  ...extra,
});
const mods = { str: 0, dex: 2, con: 1, int: 4, wis: 3, cha: 5 };
const blast = { id: "srd521:eldritch-blast", name: "Descarga sobrenatural", level: 0, school: "evocation" as const };
const attack = { resolution: "attack" as const, damageType: "force" as const };

describe("rasgos de lanzadores", () => {
  it("las opciones aparecen según clase, nivel y subclase", () => {
    const keys = (source: Source) => classChoicesFor(source).map((choice) => choice.key);
    expect(keys(make("2024", [["warlock", 1]]))).toEqual(["warlock:agonizingBlast"]);
    expect(keys(make("2014", [["warlock", 1]]))).toEqual([]);
    expect(keys(make("2024", [["cleric", 7]]))).toEqual(["cleric:blessedStrikes"]);
    expect(keys(make("2024", [["sorcerer", 3, "Hechicería dracónica"]]))).toEqual(["sorcerer:dragonElement"]);
    expect(keys(make("2014", [["ranger", 3, "Cazador"]]))).toEqual(["ranger:huntersPrey"]);
  });

  it("Explosión agonizante suma CAR a cada rayo de Descarga sobrenatural", () => {
    const warlock = make("2024", [["warlock", 11]], { classChoices: { "warlock:agonizingBlast": "on" } });
    const bonus = spellDamageBonus(warlock, blast, attack, mods);
    expect(bonus.perInstance).toBe(5);
    const effect: SpellEffect = {
      resolution: "attack",
      save: null,
      halfOnSave: false,
      dice: "1d10",
      addModifier: false,
      bonus: 0,
      damageType: "force",
      instances: 1,
      upcastDice: "",
      upcastEvery: 1,
      upcastInstances: 0,
      cantripScaling: "instances",
    };
    const plan = planSpellCast(blast, effect, 0, 11, {
      ability: "cha",
      modifier: 5,
      attackBonus: 9,
      saveDc: 17,
      perInstanceBonus: bonus.perInstance,
      flatBonus: bonus.flat,
    });
    expect(plan.amount?.formula).toBe("3d10+15");
    expect(plan.amount?.perInstance).toBe("1d10+5");
    expect(spellDamageBonus(make("2024", [["warlock", 11]]), blast, attack, mods).perInstance).toBe(0);
  });

  it("Lanzamiento potente, Afinidad elemental y Evocación potenciada", () => {
    const cleric = make("2024", [["cleric", 7]], { classChoices: { "cleric:blessedStrikes": "potentSpellcasting" } });
    const flame = { id: "srd521:sacred-flame", name: "Llama sagrada", level: 0, school: "evocation" as const };
    expect(spellDamageBonus(cleric, flame, { resolution: "save", damageType: "radiant" }, mods).flat).toBe(3);
    const fireball = { id: "srd521:fireball", name: "Bola de fuego", level: 3, school: "evocation" as const };
    const fire = { resolution: "save" as const, damageType: "fire" as const };
    const sorcerer = make("2024", [["sorcerer", 6, "Hechicería dracónica"]], {
      classChoices: { "sorcerer:dragonElement": "fire" },
    });
    expect(spellDamageBonus(sorcerer, fireball, fire, mods).flat).toBe(5);
    expect(spellDamageBonus(sorcerer, fireball, { ...fire, damageType: "cold" }, mods).flat).toBe(0);
    const evoker = make("2014", [["wizard", 10, "Escuela de Evocación"]]);
    expect(spellDamageBonus(evoker, fireball, fire, mods).flat).toBe(4);
    expect(spellDamageBonus(make("2014", [["wizard", 9, "Escuela de Evocación"]]), fireball, fire, mods).flat).toBe(0);
  });

  it("dados extra con armas: Golpe divino, Marca del cazador, Asesino de colosos", () => {
    const life = make("2014", [["cleric", 14, "Dominio de la Vida"]]);
    expect(casterWeaponExtras(life, { ranged: false })).toEqual([
      expect.objectContaining({ label: "Golpe divino", dice: "2d8" }),
    ]);
    const ranger = make("2024", [["ranger", 5, "Cazador"]], {
      classChoices: { "ranger:huntersPrey": "colossusSlayer" },
      spellcasting: { concentration: "srd521:hunters-mark" },
    });
    expect(casterWeaponExtras(ranger, { ranged: true }).map((extra) => `${extra.label} ${extra.dice}`)).toEqual([
      "Marca del cazador 1d6",
      "Asesino de colosos 1d8",
    ]);
  });
});
