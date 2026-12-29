import { addTombstone, db } from "./database";
import { mergeById } from "../models/sharedPack";
import { customSpellInputSchema, spellSchema, type CustomSpellInput, type Spell } from "../models/spell";
import type { CustomSubclass } from "../models/subclass";
import type { CustomFeat } from "../models/customFeat";
import type { CustomItem } from "../models/customItem";

// Los tuyos (personalizados y de tus paquetes) y los de los paquetes que compartió el DM de tus mesas.
export async function listCustomSpells(): Promise<Spell[]> {
  const [own, shared] = await Promise.all([db.spells.toArray(), db.sharedPacks.toArray()]);
  return mergeById(
    own,
    shared.flatMap((pack) => pack.spells),
  );
}

// Lo mismo para las subclases.
export async function listCustomSubclasses(): Promise<CustomSubclass[]> {
  const [own, shared] = await Promise.all([db.subclasses.toArray(), db.sharedPacks.toArray()]);
  return mergeById(
    own,
    shared.flatMap((pack) => pack.subclasses),
  );
}

// Dotes de tus paquetes y de los que compartió el DM.
export async function listCustomFeats(): Promise<CustomFeat[]> {
  const [own, shared] = await Promise.all([db.feats.toArray(), db.sharedPacks.toArray()]);
  return mergeById(
    own,
    shared.flatMap((pack) => pack.feats ?? []),
  );
}

// Objetos de tus paquetes y de los que compartió el DM.
export async function listCustomItems(): Promise<CustomItem[]> {
  const [own, shared] = await Promise.all([db.items.toArray(), db.sharedPacks.toArray()]);
  return mergeById(
    own,
    shared.flatMap((pack) => pack.items ?? []),
  );
}

// Valida antes de guardar. El id empieza con "custom:" para no chocar nunca con los del SRD.
export async function createCustomSpell(input: CustomSpellInput): Promise<Spell> {
  const data = customSpellInputSchema.parse(input);
  const spell = spellSchema.parse({
    ...data,
    id: `custom:${crypto.randomUUID()}`,
    source: data.source || "Personalizado",
    updatedAt: new Date().toISOString(),
  });
  await db.spells.add(spell);
  return spell;
}

export async function updateCustomSpell(id: string, input: CustomSpellInput): Promise<Spell> {
  const current = await db.spells.get(id);
  if (!current) throw new Error("No existe ese hechizo personalizado.");

  const data = customSpellInputSchema.parse(input);
  const spell = spellSchema.parse({
    ...data,
    id,
    source: data.source || "Personalizado",
    updatedAt: new Date().toISOString(),
  });
  await db.spells.put(spell);
  return spell;
}

export async function deleteCustomSpell(id: string): Promise<void> {
  await db.transaction("rw", db.spells, db.tombstones, async () => {
    await db.spells.delete(id);
    await addTombstone("spells", id); // para borrarlo también de la nube
  });
}

// Cuántos personajes tienen este hechizo en su libro (para avisar antes de borrarlo).
export async function countCharactersUsingSpell(spellId: string): Promise<number> {
  const characters = await db.characters.toArray();
  return characters.filter((character) => character.spellcasting.spells.some((entry) => entry.spellId === spellId))
    .length;
}
