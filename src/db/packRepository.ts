import type { ParsedPack } from "../content/packs/packFormat";
import type { Spell } from "../models/spell";
import { OWN_SUBCLASS_PACK, type CustomSubclass } from "../models/subclass";
import { addTombstone, db } from "./database";

// Los hechizos de un paquete se guardan con los personalizados (id "pack:<paquete>:<edición>:<clave>"),
// así se sincronizan solos con tu cuenta y aparecen en el buscador. Sus subclases van en su propia tabla
// con el mismo tipo de id y salen en el menú de subclases.

export interface InstalledPack {
  slug: string;
  name: string;
  spellCount: number;
  subclassCount: number;
  editions: string[];
}

const prefix = (slug: string) => `pack:${slug}:`;
export const isPackSpell = (spell: Pick<Spell, "id">) => spell.id.startsWith("pack:");

export function installedPacks(spells: Spell[], subclasses: CustomSubclass[] = []): InstalledPack[] {
  const packs = new Map<string, InstalledPack>();
  const add = (item: { id: string; source: string; edition: string }, kind: "spell" | "subclass") => {
    if (!item.id.startsWith("pack:")) return;
    const slug = item.id.split(":")[1] ?? "";
    const pack = packs.get(slug) ?? { slug, name: item.source, spellCount: 0, subclassCount: 0, editions: [] };
    if (kind === "spell") pack.spellCount += 1;
    else pack.subclassCount += 1;
    if (!pack.editions.includes(item.edition)) pack.editions.push(item.edition);
    packs.set(slug, pack);
  };
  for (const spell of spells) add(spell, "spell");
  for (const subclass of subclasses) add(subclass, "subclass");
  return [...packs.values()].sort((a, b) => a.name.localeCompare(b.name, "es"));
}

export interface ImportPackResult {
  added: number;
  removed: number;
  subclassesAdded: number;
  subclassesRemoved: number;
}

// Importar otra vez un paquete con el mismo nombre lo actualiza: se reemplaza su contenido
// (lo que ya no viene en el archivo se quita).
export async function importPack(pack: ParsedPack): Promise<ImportPackResult> {
  if (pack.spells.length === 0 && pack.subclasses.length === 0) {
    throw new Error("No hay hechizos ni subclases válidos para importar.");
  }
  if (pack.slug === OWN_SUBCLASS_PACK.slug) {
    throw new Error(
      `"${OWN_SUBCLASS_PACK.name}" es el nombre de las subclases que creas en la app: cambia el nombre del paquete.`,
    );
  }
  return db.transaction("rw", db.spells, db.subclasses, db.tombstones, async () => {
    const existing = await db.spells.filter((spell) => spell.id.startsWith(prefix(pack.slug))).toArray();
    const incoming = new Set(pack.spells.map((spell) => spell.id));
    const stale = existing.filter((spell) => !incoming.has(spell.id));
    for (const spell of stale) {
      await db.spells.delete(spell.id);
      await addTombstone("spells", spell.id);
    }
    await db.spells.bulkPut(pack.spells);

    const existingSubclasses = await db.subclasses.filter((item) => item.id.startsWith(prefix(pack.slug))).toArray();
    const incomingSubclasses = new Set(pack.subclasses.map((item) => item.id));
    const staleSubclasses = existingSubclasses.filter((item) => !incomingSubclasses.has(item.id));
    for (const subclass of staleSubclasses) {
      await db.subclasses.delete(subclass.id);
      await addTombstone("subclasses", subclass.id);
    }
    await db.subclasses.bulkPut(pack.subclasses);
    return {
      added: pack.spells.length,
      removed: stale.length,
      subclassesAdded: pack.subclasses.length,
      subclassesRemoved: staleSubclasses.length,
    };
  });
}

export async function removePack(slug: string): Promise<{ spells: number; subclasses: number }> {
  return db.transaction("rw", db.spells, db.subclasses, db.tombstones, async () => {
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
    return { spells: spells.length, subclasses: subclasses.length };
  });
}

// Cuántos personajes usan hechizos del paquete (para avisar antes de quitarlo).
export async function countCharactersUsingPack(slug: string): Promise<number> {
  const characters = await db.characters.toArray();
  return characters.filter((character) =>
    character.spellcasting.spells.some((entry) => entry.spellId.startsWith(prefix(slug))),
  ).length;
}
