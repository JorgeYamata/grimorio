import Dexie, { type EntityTable, type Transaction } from "dexie";
import { characterSchema, type Character } from "../models/character";
import { upgradeToCurrent } from "../models/migrations";
import { spellSchema, type Spell } from "../models/spell";
import type { SharedPack } from "../models/sharedPack";
import type { CustomSubclass } from "../models/subclass";
import type { CustomFeat } from "../models/customFeat";
import type { CustomItem } from "../models/customItem";

// Base de datos local del navegador (IndexedDB) llamada "grimorio".
// Qué se borró para siempre en este dispositivo y todavía hay que borrar de la nube.
export type SyncedTable = "characters" | "spells" | "subclasses" | "feats" | "items";
export interface Tombstone {
  key: string; // "characters:<id>", "spells:<id>" o "subclasses:<id>"
  table: SyncedTable;
  id: string;
  deletedAt: string;
}

// Datos sueltos de la app (p. ej. qué cuenta sincronizó este dispositivo y cuándo).
export interface MetaEntry {
  key: string;
  value: string;
}

export const db = new Dexie("grimorio") as Dexie & {
  characters: EntityTable<Character, "id">;
  spells: EntityTable<Spell, "id">; // hechizos personalizados (los del SRD vienen dentro de la app)
  subclasses: EntityTable<CustomSubclass, "id">; // subclases de los paquetes (las del SRD vienen en la app)
  feats: EntityTable<CustomFeat, "id">; // dotes de los paquetes (las del SRD vienen en la app)
  items: EntityTable<CustomItem, "id">; // objetos de los paquetes (armas, armaduras, objetos mágicos)
  sharedPacks: EntityTable<SharedPack, "key">; // paquetes que compartió el DM de alguna de tus mesas
  tombstones: EntityTable<Tombstone, "key">;
  meta: EntityTable<MetaEntry, "key">;
};

// Actualiza todos los personajes guardados al formato actual.
// upgradeToCurrent sabe convertir desde cualquier versión anterior.
function migrateAll(transaction: Transaction) {
  return transaction
    .table("characters")
    .toCollection()
    .modify((character) => {
      Object.assign(character, upgradeToCurrent(character));
    });
}

// Aquí solo se listan los campos que sirven para buscar u ordenar (índices);
// el resto de cada registro se guarda completo de todos modos.
db.version(1).stores({ characters: "id, updatedAt" });
db.version(2).stores({ characters: "id, updatedAt" }).upgrade(migrateAll);
db.version(3).stores({ characters: "id, updatedAt" }).upgrade(migrateAll);
db.version(4).stores({ characters: "id, updatedAt" }).upgrade(migrateAll);
// Versión 5: nueva tabla para hechizos personalizados. Los personajes no cambian.
db.version(5).stores({ characters: "id, updatedAt", spells: "id, edition" });
// Versión 6: personajes al formato 5 (catálogo de clases, aumentos, dotes, dados de golpe).
db.version(6).stores({ characters: "id, updatedAt", spells: "id, edition" }).upgrade(migrateAll);
// Versión 7: lápidas (borrados pendientes de subir a la nube) y datos de la app. Nada cambia en los personajes.
db.version(7).stores({
  characters: "id, updatedAt",
  spells: "id, edition",
  tombstones: "key, table",
  meta: "key",
});

// Versión 8: personajes al formato 6 (mesa cuyo DM controla la XP).
db.version(8)
  .stores({ characters: "id, updatedAt", spells: "id, edition", tombstones: "key, table", meta: "key" })
  .upgrade(migrateAll);

// Versión 9: rellena los campos nuevos que tienen valor por defecto (datos de armas, regla de críticos,
// recursos de clase, tiradas de hechizos) en personajes y hechizos guardados antes de existir.
db.version(9)
  .stores({ characters: "id, updatedAt", spells: "id, edition", tombstones: "key, table", meta: "key" })
  .upgrade(async (transaction) => {
    await transaction
      .table("characters")
      .toCollection()
      .modify((character) => {
        const result = characterSchema.safeParse(upgradeToCurrent(character));
        if (result.success) Object.assign(character, result.data);
      });
    await transaction
      .table("spells")
      .toCollection()
      .modify((spell) => {
        const result = spellSchema.safeParse(spell);
        if (result.success) Object.assign(spell, result.data);
      });
  });

// Versión 10: tabla para las subclases de los paquetes de contenido. Nada cambia en lo demás.
db.version(10).stores({
  characters: "id, updatedAt",
  spells: "id, edition",
  subclasses: "id, classId",
  tombstones: "key, table",
  meta: "key",
});

// Versión 11: paquetes compartidos en las mesas (no se sincronizan con tu cuenta: vienen de la mesa).
db.version(11).stores({
  characters: "id, updatedAt",
  spells: "id, edition",
  subclasses: "id, classId",
  sharedPacks: "key, tableId",
  tombstones: "key, table",
  meta: "key",
});

// Versión 12: dotes de los paquetes de contenido.
db.version(12).stores({
  characters: "id, updatedAt",
  spells: "id, edition",
  subclasses: "id, classId",
  feats: "id, edition",
  sharedPacks: "key, tableId",
  tombstones: "key, table",
  meta: "key",
});

// Versión 13: objetos de los paquetes de contenido.
db.version(13).stores({
  characters: "id, updatedAt",
  spells: "id, edition",
  subclasses: "id, classId",
  feats: "id, edition",
  items: "id",
  sharedPacks: "key, tableId",
  tombstones: "key, table",
  meta: "key",
});

export async function addTombstone(table: SyncedTable, id: string): Promise<void> {
  await db.tombstones.put({ key: `${table}:${id}`, table, id, deletedAt: new Date().toISOString() });
}

export async function getMeta(key: string): Promise<string | undefined> {
  return (await db.meta.get(key))?.value;
}

export async function setMeta(key: string, value: string | null): Promise<void> {
  if (value === null) await db.meta.delete(key);
  else await db.meta.put({ key, value });
}
