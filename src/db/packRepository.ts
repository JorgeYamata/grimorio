import type { ParsedPack } from "../content/packs/packFormat";
import type { Spell } from "../models/spell";
import { addTombstone, db } from "./database";

// Los hechizos de un paquete se guardan con los personalizados (id "pack:<paquete>:<edición>:<clave>"),
// así se sincronizan solos con tu cuenta y aparecen en el buscador.

export interface InstalledPack {
  slug: string;
  name: string;
  spellCount: number;
  editions: string[];
}

const prefix = (slug: string) => `pack:${slug}:`;
export const isPackSpell = (spell: Pick<Spell, "id">) => spell.id.startsWith("pack:");

export function installedPacks(spells: Spell[]): InstalledPack[] {
  const packs = new Map<string, InstalledPack>();
  for (const spell of spells) {
    if (!isPackSpell(spell)) continue;
    const slug = spell.id.split(":")[1] ?? "";
    const pack = packs.get(slug) ?? { slug, name: spell.source, spellCount: 0, editions: [] };
    pack.spellCount += 1;
    if (!pack.editions.includes(spell.edition)) pack.editions.push(spell.edition);
    packs.set(slug, pack);
  }
  return [...packs.values()].sort((a, b) => a.name.localeCompare(b.name, "es"));
}

// Importar otra vez un paquete con el mismo nombre lo actualiza: se reemplazan sus hechizos
// (los que ya no vienen en el archivo se quitan).
export async function importPack(pack: ParsedPack): Promise<{ added: number; removed: number }> {
  if (pack.spells.length === 0) throw new Error("No hay hechizos válidos para importar.");
  return db.transaction("rw", db.spells, db.tombstones, async () => {
    const existing = await db.spells.filter((spell) => spell.id.startsWith(prefix(pack.slug))).toArray();
    const incoming = new Set(pack.spells.map((spell) => spell.id));
    const stale = existing.filter((spell) => !incoming.has(spell.id));
    for (const spell of stale) {
      await db.spells.delete(spell.id);
      await addTombstone("spells", spell.id);
    }
    await db.spells.bulkPut(pack.spells);
    return { added: pack.spells.length, removed: stale.length };
  });
}

export async function removePack(slug: string): Promise<number> {
  return db.transaction("rw", db.spells, db.tombstones, async () => {
    const spells = await db.spells.filter((spell) => spell.id.startsWith(prefix(slug))).toArray();
    for (const spell of spells) {
      await db.spells.delete(spell.id);
      await addTombstone("spells", spell.id);
    }
    return spells.length;
  });
}

// Cuántos personajes usan hechizos del paquete (para avisar antes de quitarlo).
export async function countCharactersUsingPack(slug: string): Promise<number> {
  const characters = await db.characters.toArray();
  return characters.filter((character) =>
    character.spellcasting.spells.some((entry) => entry.spellId.startsWith(prefix(slug))),
  ).length;
}
