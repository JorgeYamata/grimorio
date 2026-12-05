import { describe, expect, it } from "vitest";
import { spellEffectSchema, type SpellEffectInput } from "../../models/spell";
import { casterClassFor, cantripTier, planSpellCast, type SpellCaster } from "./spellEffects";

const caster: SpellCaster = {
  ability: "wis",
  modifier: 3,
  attackBonus: 5,
  saveDc: 13,
};
const effect = (input: SpellEffectInput) => spellEffectSchema.parse(input);

const fireBolt = effect({
  resolution: "attack",
  dice: "1d10",
  damageType: "fire",
  cantripScaling: "dice",
});
const fireball = effect({
  resolution: "save",
  save: "dex",
  halfOnSave: true,
  dice: "8d6",
  damageType: "fire",
  upcastDice: "1d6",
});
const magicMissile = effect({
  resolution: "auto",
  dice: "1d4",
  bonus: 1,
  damageType: "force",
  instances: 3,
  upcastInstances: 1,
});
const cureWounds = effect({
  resolution: "heal",
  dice: "1d8",
  addModifier: true,
  upcastDice: "1d8",
});
const spiritualWeapon2014 = effect({
  resolution: "attack",
  dice: "1d8",
  addModifier: true,
  damageType: "force",
  upcastDice: "1d8",
  upcastEvery: 2,
});
const eldritchBlast = effect({
  resolution: "attack",
  dice: "1d10",
  damageType: "force",
  cantripScaling: "instances",
});

describe("trucos", () => {
  it("mejoran en los niveles 5, 11 y 17", () => {
    expect([1, 4, 5, 10, 11, 16, 17, 20].map(cantripTier)).toEqual([1, 1, 2, 2, 3, 3, 4, 4]);
  });

  it("Descarga de fuego suma dados según el nivel del personaje", () => {
    expect(planSpellCast({ level: 0 }, fireBolt, 0, 1, caster).amount?.formula).toBe("1d10");
    expect(planSpellCast({ level: 0 }, fireBolt, 0, 5, caster).amount?.formula).toBe("2d10");
    expect(planSpellCast({ level: 0 }, fireBolt, 0, 17, caster).amount?.formula).toBe("4d10");
  });

  it("los trucos de rayos suman rayos, no dados", () => {
    const plan = planSpellCast({ level: 0 }, eldritchBlast, 0, 11, caster);
    expect(plan.amount).toMatchObject({
      instances: 3,
      perInstance: "1d10",
      formula: "3d10",
    });
  });
});

describe("hechizos de ataque", () => {
  it("dan el bonificador de ataque y el crítico", () => {
    const plan = planSpellCast({ level: 0 }, fireBolt, 0, 1, caster);
    expect(plan.attackBonus).toBe(5);
    expect(plan.save).toBeNull();
    expect(plan.critical).toBe("2d10");
  });

  it("el crítico respeta la regla de máximo + dado", () => {
    expect(planSpellCast({ level: 0 }, fireBolt, 0, 1, caster, "maxPlusRoll").critical).toBe("10+1d10");
  });

  it("Arma espiritual 2014 sube un dado cada dos niveles de espacio", () => {
    const at = (level: number) => planSpellCast({ level: 2 }, spiritualWeapon2014, level, 5, caster).amount?.formula;
    expect(at(2)).toBe("1d8+3");
    expect(at(3)).toBe("1d8+3");
    expect(at(4)).toBe("2d8+3");
    expect(at(6)).toBe("3d8+3");
  });
});

describe("salvaciones", () => {
  it("Bola de fuego da la CD, la característica y sube 1d6 por nivel", () => {
    const plan = planSpellCast({ level: 3 }, fireball, 5, 9, caster);
    expect(plan.save).toEqual({ ability: "dex", dc: 13, halfOnSave: true });
    expect(plan.attackBonus).toBeNull();
    expect(plan.critical).toBeNull();
    expect(plan.amount).toMatchObject({
      kind: "damage",
      damageType: "fire",
      formula: "10d6",
    });
  });

  it("una salvación sin daño no tiene tirada de daño", () => {
    const holdPerson = effect({ resolution: "save", save: "wis" });
    const plan = planSpellCast({ level: 2 }, holdPerson, 2, 3, caster);
    expect(plan.save?.dc).toBe(13);
    expect(plan.amount).toBeNull();
  });
});

describe("dardos y curaciones", () => {
  it("Proyectil mágico: 3 dardos de 1d4+1 y uno más por nivel", () => {
    expect(planSpellCast({ level: 1 }, magicMissile, 1, 1, caster).amount).toMatchObject({
      instances: 3,
      perInstance: "1d4+1",
      formula: "3d4+3",
    });
    expect(planSpellCast({ level: 1 }, magicMissile, 3, 5, caster).amount?.formula).toBe("5d4+5");
  });

  it("Curar heridas suma el modificador y sube 1d8 por nivel", () => {
    const plan = planSpellCast({ level: 1 }, cureWounds, 2, 3, caster);
    expect(plan.amount).toMatchObject({
      kind: "healing",
      damageType: null,
      formula: "2d8+3",
    });
  });

  it("no se puede lanzar por debajo del nivel del hechizo", () => {
    expect(planSpellCast({ level: 3 }, fireball, 1, 9, caster).amount?.formula).toBe("8d6");
  });
});

describe("clase lanzadora", () => {
  it("elige la clase cuya lista incluye el hechizo", () => {
    const casterClasses = [
      { classIndex: 0, name: "mago" },
      { classIndex: 1, name: "clérigo" },
    ];
    const classes = [{ classId: "wizard" }, { classId: "cleric" }];
    expect(casterClassFor({ classes: ["cleric"] }, casterClasses, classes)?.name).toBe("clérigo");
    expect(casterClassFor({ classes: ["druid"] }, casterClasses, classes)?.name).toBe("mago");
    expect(casterClassFor({ classes: ["druid"] }, [], classes)).toBeNull();
  });
});

describe("datos del efecto", () => {
  it("rechaza dados mal escritos", () => {
    expect(spellEffectSchema.safeParse({ resolution: "attack", dice: "mucho" }).success).toBe(false);
    expect(spellEffectSchema.safeParse({ resolution: "attack", dice: "1d10+5" }).success).toBe(false);
    expect(spellEffectSchema.safeParse({ resolution: "attack", dice: "2d8 + 1d6" }).success).toBe(true);
  });
});
