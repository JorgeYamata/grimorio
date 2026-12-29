import "fake-indexeddb/auto";
import { setCustomSubclasses } from "../content/customContent";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "./database";
import { defaultCombat } from "../models/character";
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

setCustomSubclasses([]); // como si la app ya hubiera cargado las subclases del jugador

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

  it("suma y resta los PG de dotes y especie a los PG máximos", async () => {
    const created = await createCharacter(basicInput, { combat: { ...defaultCombat(), hpMax: 10, hpCurrent: 10 } });
    const tough = {
      id: "duro",
      featId: null,
      name: "Duro",
      category: "general" as const,
      source: "",
      description: "",
      effects: [{ target: "hpPerLevel" as const, value: 2, addProficiency: false, condition: "always" as const }],
      sheetEffects: [],
    };
    const withFeat = await updateCharacter(created.id, { feats: [tough] });
    expect(withFeat.combat.hpMax).toBe(12);
    expect(withFeat.combat.hpCurrent).toBe(12);

    const levelled = await updateCharacter(created.id, {
      classes: [{ ...withFeat.classes[0], level: 3 }],
      combat: { ...withFeat.combat, hpMax: withFeat.combat.hpMax + 10 },
    });
    expect(levelled.combat.hpMax).toBe(26); // 12 + 10 del nivel + 4 de Duro por los 2 niveles nuevos

    const dwarf = await updateCharacter(created.id, { speciesId: "srd521:dwarf" });
    expect(dwarf.combat.hpMax).toBe(29);

    const removed = await updateCharacter(created.id, { feats: [], speciesId: null });
    expect(removed.combat.hpMax).toBe(20);
    expect(removed.combat.hpCurrent).toBe(19); // los PG actuales no suben al quitar, solo se recortan
    expect(removed.hpBonusApplied).toBe(0);
  });

  it("al repartir CON del trasfondo después de crear, los PG máximos suben solos", async () => {
    const created = await createCharacter(basicInput, {
      abilityScores: { str: 10, dex: 10, con: 13, int: 10, wis: 10, cha: 10 },
      combat: { ...defaultCombat(), hpMax: 11, hpCurrent: 11 },
      hpConModApplied: 1,
    });
    const bonus = { id: "t", ability: "con" as const, value: 1, source: "Trasfondo: Soldado" };
    const updated = await updateCharacter(created.id, { abilityBonuses: [bonus] });
    expect(updated.combat).toMatchObject({ hpMax: 12, hpCurrent: 12 });
    const removed = await updateCharacter(created.id, { abilityBonuses: [] });
    expect(removed.combat).toMatchObject({ hpMax: 11, hpCurrent: 11 });
  });

  it("en un personaje de antes, el primer aumento de CON también ajusta los PG", async () => {
    const created = await createCharacter(basicInput, {
      abilityScores: { str: 10, dex: 10, con: 13, int: 10, wis: 10, cha: 10 },
      combat: { ...defaultCombat(), hpMax: 11, hpCurrent: 11 },
    });
    await db.characters.update(created.id, { hpConModApplied: null }); // como si fuera de antes
    const bonus = { id: "t", ability: "con" as const, value: 1, source: "Trasfondo: Soldado" };
    const updated = await updateCharacter(created.id, { abilityBonuses: [bonus] });
    expect(updated.combat.hpMax).toBe(12);
    expect(updated.hpConModApplied).toBe(2);
  });
});
