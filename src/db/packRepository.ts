import type { ParsedPack } from "../content/packs/packFormat";
import type { Spell } from "../models/spell";
import { OWN_SUBCLASS_PACK, type CustomSubclass } from "../models/subclass";
import type { CustomFeat } from "../models/customFeat";
import type { CustomItem } from "../models/customItem";
import { addTombstone, db } from "./database";

// Los hechizos de un paquete se guardan con los personalizados (id "pack:<paquete>:<edición>:<clave>"),
// así se sincronizan solos con tu cuenta y aparecen en el buscador. Sus subclases van en su propia tabla
// con el mismo tipo de id y salen en el menú de subclases; sus dotes, en la tabla de dotes y en el catálogo.

export interface InstalledPack {
  slug: string;
  name: string;
  spellCount: number;
  subclassCount: number;
  featCount: number;
  itemCount: number;
  editions: string[];
}

const prefix = (slug: string) => `pack:${slug}:`;
export const isPackSpell = (spell: Pick<Spell, "id">) => spell.id.startsWith("pack:");

export function installedPacks(
  spells: Spell[],
  subclasses: CustomSubclass[] = [],
  feats: CustomFeat[] = [],
  items: CustomItem[] = [],
): InstalledPack[] {
  const packs = new Map<string, InstalledPack>();
  const add = (
    item: { id: string; source: string; edition: string | null },
    kind: "spell" | "subclass" | "feat" | "item",
  ) => {
    if (!item.id.startsWith("pack:")) return;
    const slug = item.id.split(":")[1] ?? "";
    const pack = packs.get(slug) ?? {
      slug,
      name: item.source,
      spellCount: 0,
      subclassCount: 0,
      featCount: 0,
      itemCount: 0,
      editions: [],
    };
    if (kind === "spell") pack.spellCount += 1;
    else if (kind === "subclass") pack.subclassCount += 1;
    else if (kind === "feat") pack.featCount += 1;
    else pack.itemCount += 1;
    if (item.edition && !pack.editions.includes(item.edition)) pack.editions.push(item.edition);
    packs.set(slug, pack);
  };
  for (const spell of spells) add(spell, "spell");
  for (const subclass of subclasses) add(subclass, "subclass");
  for (const feat of feats) add(feat, "feat");
  for (const item of items) add(item, "item");
  return [...packs.values()].sort((a, b) => a.name.localeCompare(b.name, "es"));
}

export interface ImportPackResult {
  added: number;
  removed: number;
  subclassesAdded: number;
  subclassesRemoved: number;
  featsAdded: number;
  featsRemoved: number;
  itemsAdded: number;
  itemsRemoved: number;
}

// Importar otra vez un paquete con el mismo nombre lo actualiza: se reemplaza su contenido
// (lo que ya no viene en el archivo se quita).
export async function importPack(pack: ParsedPack): Promise<ImportPackResult> {
  if (pack.spells.length + pack.subclasses.length + pack.feats.length + pack.items.length === 0) {
    throw new Error("No hay hechizos, subclases, dotes ni objetos válidos para importar.");
  }
  if (pack.slug === OWN_SUBCLASS_PACK.slug) {
    throw new Error(
      `"${OWN_SUBCLASS_PACK.name}" es el nombre de las subclases que creas en la app: cambia el nombre del paquete.`,
    );
  }
  // Una hoja de cálculo trae un solo tipo: lo demás del paquete se queda como estaba.
  const replaces = (kind: "spells" | "subclasses" | "feats" | "items") => !pack.kinds || pack.kinds.includes(kind);
  return db.transaction("rw", [db.spells, db.subclasses, db.feats, db.items, db.tombstones], async () => {
    const existing = !replaces("spells")
      ? []
      : await db.spells.filter((spell) => spell.id.startsWith(prefix(pack.slug))).toArray();
    const incoming = new Set(pack.spells.map((spell) => spell.id));
    const stale = existing.filter((spell) => !incoming.has(spell.id));
    for (const spell of stale) {
      await db.spells.delete(spell.id);
      await addTombstone("spells", spell.id);
    }
    await db.spells.bulkPut(pack.spells);

    const existingSubclasses = !replaces("subclasses")
      ? []
      : await db.subclasses.filter((item) => item.id.startsWith(prefix(pack.slug))).toArray();
    const incomingSubclasses = new Set(pack.subclasses.map((item) => item.id));
    const staleSubclasses = existingSubclasses.filter((item) => !incomingSubclasses.has(item.id));
    for (const subclass of staleSubclasses) {
      await db.subclasses.delete(subclass.id);
      await addTombstone("subclasses", subclass.id);
    }
    await db.subclasses.bulkPut(pack.subclasses);

    const existingFeats = !replaces("feats")
      ? []
      : await db.feats.filter((item) => item.id.startsWith(prefix(pack.slug))).toArray();
    const incomingFeats = new Set(pack.feats.map((item) => item.id));
    const staleFeats = existingFeats.filter((item) => !incomingFeats.has(item.id));
    for (const feat of staleFeats) {
      await db.feats.delete(feat.id);
      await addTombstone("feats", feat.id);
    }
    await db.feats.bulkPut(pack.feats);

    const existingItems = !replaces("items")
      ? []
      : await db.items.filter((item) => item.id.startsWith(prefix(pack.slug))).toArray();
    const incomingItems = new Set(pack.items.map((item) => item.id));
    const staleItems = existingItems.filter((item) => !incomingItems.has(item.id));
    for (const item of staleItems) {
      await db.items.delete(item.id);
      await addTombstone("items", item.id);
    }
    await db.items.bulkPut(pack.items);
    return {
      added: pack.spells.length,
      removed: stale.length,
      subclassesAdded: pack.subclasses.length,
      subclassesRemoved: staleSubclasses.length,
      featsAdded: pack.feats.length,
      featsRemoved: staleFeats.length,
      itemsAdded: pack.items.length,
      itemsRemoved: staleItems.length,
    };
  });
}

export async function removePack(
  slug: string,
): Promise<{ spells: number; subclasses: number; feats: number; items: number }> {
  return db.transaction("rw", [db.spells, db.subclasses, db.feats, db.items, db.tombstones], async () => {
    const spells = await db.spells.filter((spell) => spell.id.startsWith(prefix(slug))).toArray();
    for (const spell of spells) {
      await db.spells.delete(spell.id);
      await addTombstone("spells", spell.id);
    }
    const subclasses = await db.subclasses.filter((item) => item.id.startsWith(prefix(slug))).toArray();
    for (const subclass of subclasses) {
      await db.subclasses.delete(subclass.id);
      await addTombstone("subclasses", subclass.id);
    }
    const feats = await db.feats.filter((item) => item.id.startsWith(prefix(slug))).toArray();
    for (const feat of feats) {
      await db.feats.delete(feat.id);
      await addTombstone("feats", feat.id);
    }
    const items = await db.items.filter((item) => item.id.startsWith(prefix(slug))).toArray();
    for (const item of items) {
      await db.items.delete(item.id);
      await addTombstone("items", item.id);
    }
    return { spells: spells.length, subclasses: subclasses.length, feats: feats.length, items: items.length };
  });
}

// Cuántos personajes usan hechizos del paquete (para avisar antes de quitarlo). Las dotes ya están copiadas
// en cada personaje, así que quitar el paquete no se las quita.
export async function countCharactersUsingPack(slug: string): Promise<number> {
  const characters = await db.characters.toArray();
  return characters.filter((character) =>
    character.spellcasting.spells.some((entry) => entry.spellId.startsWith(prefix(slug))),
  ).length;
}
