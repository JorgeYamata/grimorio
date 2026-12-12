import { describe, expect, it } from "vitest";
import { spellSchema } from "../../models/spell";
import { SRD_EFFECT_KEYS } from "./spellEffects";
import { SRD_SPELLS } from "./spells";

describe("hechizos del SRD incluidos", () => {
  it("todos cumplen el formato de hechizo", () => {
    for (const spell of SRD_SPELLS) {
      expect(() => spellSchema.parse(spell), spell.id).not.toThrow();
    }
  });

  it("no hay ids repetidos", () => {
    const ids = SRD_SPELLS.map((spell) => spell.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("cada hechizo indica correctamente su edición y fuente", () => {
    for (const spell of SRD_SPELLS) {
      if (spell.edition === "2014") {
        expect(spell.id.startsWith("srd51:")).toBe(true);
        expect(spell.source).toBe("SRD 5.1");
      } else {
        expect(spell.id.startsWith("srd521:")).toBe(true);
        expect(spell.source).toBe("SRD 5.2.1");
      }
    }
  });

  it("los hechizos que hacen daño o curan traen sus tiradas", () => {
    const find = (id: string) => SRD_SPELLS.find((spell) => spell.id === id);
    expect(find("srd51:fireball")?.effect).toMatchObject({ resolution: "save", save: "dex", dice: "8d6" });
    expect(find("srd51:cure-wounds")?.effect?.dice).toBe("1d8");
    expect(find("srd521:cure-wounds")?.effect?.dice).toBe("2d8");
    expect(find("srd51:spiritual-weapon")?.effect?.upcastEvery).toBe(2);
    expect(find("srd521:spiritual-weapon")?.effect?.upcastEvery).toBe(1);
    expect(find("srd51:light")?.effect).toBeNull();
  });
});

describe("catálogo SRD generado (texto oficial)", () => {
  const cantrips = (edition: "2014" | "2024") =>
    SRD_SPELLS.filter((spell) => spell.edition === edition && spell.level === 0);

  it("trae todos los trucos de las dos ediciones", () => {
    expect(cantrips("2014")).toHaveLength(24);
    expect(cantrips("2024")).toHaveLength(27);
  });

  it("trae todos los hechizos de nivel 1 de las dos ediciones", () => {
    const level1 = (edition: "2014" | "2024") =>
      SRD_SPELLS.filter((spell) => spell.edition === edition && spell.level === 1);
    expect(level1("2014")).toHaveLength(49);
    expect(level1("2024")).toHaveLength(57);
    const find = (id: string) => SRD_SPELLS.find((spell) => spell.id === id);
    expect(find("srd51:magic-missile")?.effect).toMatchObject({ instances: 3, upcastInstances: 1, bonus: 1 });
    expect(find("srd521:inflict-wounds")?.effect).toMatchObject({ resolution: "save", save: "con", halfOnSave: true });
    expect(find("srd51:inflict-wounds")?.effect).toMatchObject({ resolution: "attack", dice: "3d10" });
    expect(find("srd521:divine-smite")?.components).toMatchObject({ verbal: true, somatic: false, material: false });
  });

  it("trae todos los hechizos de nivel 2 de las dos ediciones", () => {
    const level2 = (edition: "2014" | "2024") =>
      SRD_SPELLS.filter((spell) => spell.edition === edition && spell.level === 2);
    expect(level2("2014")).toHaveLength(54);
    expect(level2("2024")).toHaveLength(57);
    const find = (id: string) => SRD_SPELLS.find((spell) => spell.id === id);
    expect(find("srd51:spiritual-weapon")?.effect).toMatchObject({ upcastEvery: 2, addModifier: true });
    expect(find("srd521:scorching-ray")?.effect).toMatchObject({ instances: 3, upcastInstances: 1 });
    expect(find("srd51:hold-person")?.description).toContain("paralizad");
  });

  it("trae todos los hechizos de nivel 3 de las dos ediciones", () => {
    const level3 = (edition: "2014" | "2024") =>
      SRD_SPELLS.filter((spell) => spell.edition === edition && spell.level === 3);
    expect(level3("2014")).toHaveLength(42);
    expect(level3("2024")).toHaveLength(42);
    const find = (id: string) => SRD_SPELLS.find((spell) => spell.id === id);
    expect(find("srd51:fireball")?.description).toContain("8d6");
    expect(find("srd521:fireball")?.effect).toMatchObject({ dice: "8d6", halfOnSave: true, upcastDice: "1d6" });
  });

  it("trae todos los hechizos de nivel 4 de las dos ediciones", () => {
    const level4 = (edition: "2014" | "2024") =>
      SRD_SPELLS.filter((spell) => spell.edition === edition && spell.level === 4);
    expect(level4("2014")).toHaveLength(31);
    expect(level4("2024")).toHaveLength(34);
    const find = (id: string) => SRD_SPELLS.find((spell) => spell.id === id);
    // La tabla de Confusión se separa en renglones.
    expect(find("srd51:confusion")?.description).toContain("\n\n• 2–6. La criatura no se mueve");
  });

  it("trae todos los hechizos de nivel 5 de las dos ediciones", () => {
    const level5 = (edition: "2014" | "2024") =>
      SRD_SPELLS.filter((spell) => spell.edition === edition && spell.level === 5);
    expect(level5("2014")).toHaveLength(37);
    expect(level5("2024")).toHaveLength(38);
    const find = (id: string) => SRD_SPELLS.find((spell) => spell.id === id);
    expect(find("srd521:mass-cure-wounds")?.effect).toMatchObject({ resolution: "heal", dice: "5d8" });
  });

  it("trae todos los hechizos de nivel 6 de las dos ediciones", () => {
    const level6 = (edition: "2014" | "2024") =>
      SRD_SPELLS.filter((spell) => spell.edition === edition && spell.level === 6);
    expect(level6("2014")).toHaveLength(31);
    expect(level6("2024")).toHaveLength(31);
    const find = (id: string) => SRD_SPELLS.find((spell) => spell.id === id);
    expect(find("srd51:disintegrate")?.effect).toMatchObject({ dice: "10d6", bonus: 40 });
  });

  it("trae todos los hechizos de nivel 7 y 8 de las dos ediciones", () => {
    const count = (edition: "2014" | "2024", level: number) =>
      SRD_SPELLS.filter((spell) => spell.edition === edition && spell.level === level).length;
    expect(count("2014", 7)).toBe(20);
    expect(count("2024", 7)).toBe(20);
    expect(count("2014", 8)).toBe(16);
    expect(count("2024", 8)).toBe(17);
    const find = (id: string) => SRD_SPELLS.find((spell) => spell.id === id);
    expect(find("srd521:finger-of-death")?.effect).toMatchObject({ dice: "7d8", bonus: 30 });
  });

  it("trae el catálogo SRD completo de las dos ediciones", () => {
    const count = (edition: "2014" | "2024", level?: number) =>
      SRD_SPELLS.filter((spell) => spell.edition === edition && (level === undefined || spell.level === level)).length;
    expect(count("2014", 9)).toBe(15);
    expect(count("2024", 9)).toBe(16);
    expect(count("2014")).toBe(319);
    expect(count("2024")).toBe(339);
    // Ya no queda ningún hechizo escrito a mano: todos tienen el texto oficial.
    expect(SRD_SPELLS.every((spell) => spell.description.length > 40)).toBe(true);
  });

  it("usa el texto oficial del SRD 5.1 en español para 2014", () => {
    const find = (id: string) => SRD_SPELLS.find((spell) => spell.id === id);
    expect(find("srd51:fire-bolt")?.description).toContain("Arrojas una mota de fuego");
    expect(find("srd51:fire-bolt")?.range).toBe("36 m");
    expect(find("srd51:fire-bolt")?.higherLevels).toContain("nivel 5 (2d10)");
    expect(find("srd521:vicious-mockery")?.effect).toMatchObject({ save: "wis", dice: "1d6" });
    expect(find("srd51:vicious-mockery")?.effect).toMatchObject({ save: "wis", dice: "1d4" });
  });

  it("los trucos que hacen daño traen tiradas que mejoran con el nivel", () => {
    for (const spell of [...cantrips("2014"), ...cantrips("2024")]) {
      if (spell.effect) expect(spell.effect.cantripScaling, spell.id).not.toBe("none");
    }
  });

  it("cada tirada configurada corresponde a un hechizo del catálogo", () => {
    for (const key of SRD_EFFECT_KEYS) {
      expect(
        SRD_SPELLS.some((spell) => spell.id.endsWith(`:${key}`)),
        key,
      ).toBe(true);
    }
  });

  it("cada truco tiene descripción, alcance y clases", () => {
    for (const spell of [...cantrips("2014"), ...cantrips("2024")]) {
      expect(spell.description.length, spell.id).toBeGreaterThan(40);
      expect(spell.classes.length, spell.id).toBeGreaterThan(0);
      if (spell.components.material) expect(spell.components.materialDescription, spell.id).not.toBe("");
    }
  });
});
