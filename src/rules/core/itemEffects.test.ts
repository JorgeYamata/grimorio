import { describe, expect, it } from "vitest";
import {
  CURRENT_SCHEMA_VERSION,
  defaultCharacterData,
  type Character,
  type FeatInstance,
  type ItemEffect,
  type InventoryItem,
} from "../../models/character";
import { createMagicItem, findMagicItem, MAGIC_ITEMS } from "../../content/srd/magicItems";
import { setCustomSubclasses } from "../../content/customContent";
import { computeStats } from "../characterStats";
import { rollAdvice } from "./advantage";
import { attunedCount, finalScores, isItemActive, scoreSource, weaponEffects } from "./itemEffects";
import { activeEffects } from "./sheetEffects";
import { damageAfterResistance } from "./martial";
import { withConHitPoints } from "./hitPointBonus";

setCustomSubclasses([]);

const item = (id: string, changes: Partial<InventoryItem> = {}) => ({
  ...createMagicItem(findMagicItem(id)!),
  ...changes,
});

function make(inventory: InventoryItem[]): Character {
  return {
    ...defaultCharacterData(),
    id: "t",
    schemaVersion: CURRENT_SCHEMA_VERSION,
    edition: "2024",
    name: "Prueba",
    classes: [
      { name: "Mago", subclass: "", level: 5, casterType: "full", spellAbility: "int", classId: "wizard", hitDie: 6 },
    ],
    species: "",
    background: "",
    alignment: "",
    abilityScores: { str: 10, dex: 14, con: 12, int: 16, wis: 10, cha: 10 },
    inventory,
    createdAt: "",
    updatedAt: "",
    deletedAt: null,
  };
}

describe("objetos mágicos", () => {
  it("solo funcionan sintonizados si lo necesitan", () => {
    expect(isItemActive(item("ring-of-protection"))).toBe(false);
    expect(isItemActive(item("ring-of-protection", { attuned: true }))).toBe(true);
    expect(isItemActive(item("boots-of-elvenkind"))).toBe(true); // no necesita sintonía: equipado
    expect(attunedCount([item("ring-of-protection", { attuned: true }), item("amulet-of-health")])).toBe(1);
  });

  it("Anillo de protección: +1 CA y +1 a todas las salvaciones", () => {
    const off = computeStats(make([item("ring-of-protection")]));
    const on = computeStats(make([item("ring-of-protection", { attuned: true })]));
    expect(on.armorClass.value).toBe(off.armorClass.value + 1);
    expect(on.saves.map((save) => save.bonus)).toEqual(off.saves.map((save) => save.bonus + 1));
  });

  it("Brazales de defensa: +2 CA solo sin armadura ni escudo", () => {
    const bracers = item("bracers-of-defense", { attuned: true });
    expect(computeStats(make([bracers])).armorClass.value).toBe(14); // 10 + DES 2 + 2
    const shield = {
      ...createMagicItem(findMagicItem("ring-of-protection")!),
      category: "shield" as const,
      effects: [],
      acBonus: 2,
      equipped: true,
    };
    expect(computeStats(make([bracers, shield])).armorClass.value).toBe(14); // 10 + 2 + escudo 2, sin brazales
  });

  it("Cinturón de fuerza de gigante fija la Fuerza (nunca la baja)", () => {
    const character = make([item("belt-of-fire-giant-strength", { attuned: true })]);
    expect(finalScores(character).str).toBe(25);
    expect(computeStats(character).modifiers.str).toBe(7);
    expect(scoreSource(character, "str")).toBe("Cinturón de fuerza de gigante de fuego");
    const strong = { ...character, abilityScores: { ...character.abilityScores, str: 26 } };
    expect(finalScores(strong).str).toBe(26);
    expect(scoreSource(strong, "str")).toBeNull();
  });

  it("Amuleto de salud: la CON 19 ajusta los PG máximos", () => {
    const base = { ...make([]), combat: { ...make([]).combat, hpMax: 30, hpCurrent: 30 }, hpConModApplied: 1 };
    const attuned = withConHitPoints({ ...base, inventory: [item("amulet-of-health", { attuned: true })] });
    expect(attuned.combat.hpMax).toBe(30 + 3 * 5); // de +1 a +4 por 5 niveles
  });

  it("Vara del guardián del pacto +2: ataque y CD de conjuros", () => {
    const off = computeStats(make([])).spellcasting.classes[0];
    const on = computeStats(make([item("rod-of-the-pact-keeper-2", { attuned: true })])).spellcasting.classes[0];
    expect(on.attackBonus).toBe(off.attackBonus + 2);
    expect(on.saveDc).toBe(off.saveDc + 2);
  });

  it("Anillo de resistencia reduce a la mitad el daño de su tipo", () => {
    const character = make([item("ring-of-resistance", { attuned: true })]);
    expect(damageAfterResistance(character, 15, "fire")).toEqual({
      amount: 7,
      reason: "resistencia por Anillo de resistencia",
    });
    expect(damageAfterResistance(character, 15, "cold").amount).toBe(15);
  });

  it("Botas élficas dan ventaja en Sigilo", () => {
    const character = make([item("boots-of-elvenkind")]);
    const advice = rollAdvice(
      character,
      { kind: "check", ability: "dex", skill: "stealth" },
      activeEffects(character, []),
    );
    expect(advice.mode).toBe("advantage");
  });

  it("todos los objetos del catálogo tienen nombre y efectos", () => {
    for (const definition of MAGIC_ITEMS)
      expect(definition.effects.length + (definition.uses ?? []).length).toBeGreaterThan(0);
    expect(new Set(MAGIC_ITEMS.map((definition) => definition.id)).size).toBe(MAGIC_ITEMS.length);
  });
});

const feat = (name: string, sheetEffects: ItemEffect[]): FeatInstance => ({
  id: name,
  featId: null,
  name,
  category: "general",
  source: "",
  description: "",
  effects: [],
  sheetEffects,
});

describe("dotes con efectos avanzados", () => {
  it("una dote escrita a mano suma a salvaciones y da resistencia, siempre activa", () => {
    const character = {
      ...make([]),
      feats: [
        feat("Mi dote", [
          { kind: "bonus", target: "save", value: 1, condition: "always" },
          { kind: "resistance", damageType: "poison" },
        ]),
      ],
    };
    expect(computeStats(character).saves[0].bonus).toBe(computeStats(make([])).saves[0].bonus + 1);
    expect(damageAfterResistance(character, 9, "poison").reason).toBe("resistencia por Mi dote");
  });

  it("efectos con armas: daño + competencia en pesadas, ataque poderoso y dado extra", () => {
    const source = {
      feats: [
        feat("Pesadas", [
          { kind: "weaponDamage", value: 0, addProficiency: true, weapons: "heavy" },
          { kind: "powerAttack", attack: -5, damage: 10, weapons: "heavy" },
        ]),
        feat("Asta", [
          { kind: "weaponExtra", label: "Otro extremo", dice: "1d4", weapons: "melee", note: "acción adicional" },
        ]),
      ],
    };
    const heavy = weaponEffects(source, { ranged: false, heavy: true }, 3);
    expect(heavy.damage).toBe(3);
    expect(heavy.power).toEqual({ attack: -5, damage: 10, sources: ["Pesadas"] });
    expect(heavy.extras).toEqual([{ label: "Otro extremo", dice: "1d4", note: "acción adicional" }]);
    const bow = weaponEffects(source, { ranged: true, heavy: false }, 3);
    expect(bow).toEqual({ damage: 0, damageNotes: [], power: null, extras: [] });
  });
});
