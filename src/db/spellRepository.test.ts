import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import type { CustomSpellInput } from "../models/spell";
import { db } from "./database";
import { createCustomSpell, deleteCustomSpell, listCustomSpells, updateCustomSpell } from "./spellRepository";

const input: CustomSpellInput = {
  edition: "2024",
  name: "Llamarada del dragón",
  level: 2,
  school: "evocation",
  castingTime: "1 acción",
  range: "30 pies",
  components: { verbal: true, somatic: true, material: false },
  duration: "Instantánea",
  concentration: false,
  ritual: false,
  classes: ["sorcerer"],
  description: "Hechizo de prueba.",
};

beforeEach(async () => {
  await db.spells.clear();
});

describe("spellRepository", () => {
  it("crea un hechizo personalizado con id propio y fuente por defecto", async () => {
    const spell = await createCustomSpell(input);
    expect(spell.id.startsWith("custom:")).toBe(true);
    expect(spell.source).toBe("Personalizado");
    expect(await listCustomSpells()).toHaveLength(1);
  });

  it("rechaza hechizos inválidos sin guardarlos", async () => {
    await expect(createCustomSpell({ ...input, name: "" })).rejects.toThrow();
    await expect(createCustomSpell({ ...input, level: 10 })).rejects.toThrow();
    expect(await listCustomSpells()).toHaveLength(0);
  });

  it("edita un hechizo existente conservando su id", async () => {
    const spell = await createCustomSpell(input);
    const updated = await updateCustomSpell(spell.id, { ...input, level: 3, source: "Mi campaña" });
    expect(updated).toMatchObject({ id: spell.id, level: 3, source: "Mi campaña" });
  });

  it("elimina un hechizo", async () => {
    const spell = await createCustomSpell(input);
    await deleteCustomSpell(spell.id);
    expect(await listCustomSpells()).toHaveLength(0);
  });
});