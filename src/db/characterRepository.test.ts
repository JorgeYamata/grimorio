import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "./database";
import {
  createCharacter,
  deleteForever,
  duplicateCharacter,
  getCharacter,
  listCharacters,
  listTrash,
  moveToTrash,
  restoreFromTrash,
  updateCharacter,
} from "./characterRepository";

const basicInput = {
  edition: "2024" as const,
  name: "Elara",
  classes: [{ name: "Maga", level: 1 }],
};

beforeEach(async () => {
  await db.characters.clear();
});

describe("characterRepository", () => {
  it("crea un personaje con valores por defecto y lo guarda", async () => {
    const created = await createCharacter(basicInput);

    expect(created.id).toBeTruthy();
    expect(created.abilityScores.str).toBe(10);
    expect(created.classes[0].subclass).toBe("");
    expect(await getCharacter(created.id)).toEqual(created);
  });

  it("rechaza un personaje sin nombre y no guarda nada", async () => {
    await expect(createCharacter({ ...basicInput, name: "   " })).rejects.toThrow();
    expect(await listCharacters()).toHaveLength(0);
  });

  it("actualiza datos sin perder los demás", async () => {
    const created = await createCharacter(basicInput);

    const updated = await updateCharacter(created.id, {
      xp: 300,
      abilityScores: { ...created.abilityScores, int: 17 },
    });

    expect(updated.xp).toBe(300);
    expect(updated.abilityScores.int).toBe(17);
    expect(updated.name).toBe("Elara");
    expect((await getCharacter(created.id))?.xp).toBe(300);
  });

  it("no guarda cambios inválidos", async () => {
    const created = await createCharacter(basicInput);

    await expect(
      updateCharacter(created.id, { abilityScores: { ...created.abilityScores, str: 0 } }),
    ).rejects.toThrow();

    expect((await getCharacter(created.id))?.abilityScores.str).toBe(10);
  });

  it("duplica un personaje con un id nuevo", async () => {
    const original = await createCharacter(basicInput);
    const copy = await duplicateCharacter(original.id);

    expect(copy.id).not.toBe(original.id);
    expect(copy.name).toBe("Elara (copia)");
    expect(await listCharacters()).toHaveLength(2);
  });

  it("la papelera oculta, restaura y solo borra para siempre desde ahí", async () => {
    const created = await createCharacter(basicInput);

    await expect(deleteForever(created.id)).rejects.toThrow();

    await moveToTrash(created.id);
    expect(await listCharacters()).toHaveLength(0);
    expect(await listTrash()).toHaveLength(1);

    await restoreFromTrash(created.id);
    expect(await listCharacters()).toHaveLength(1);

    await moveToTrash(created.id);
    await deleteForever(created.id);
    expect(await getCharacter(created.id)).toBeUndefined();
  });
});