import Dexie, { type EntityTable, type Transaction } from "dexie";
import type { Character } from "../models/character";
import { upgradeToCurrent } from "../models/migrations";
import type { Spell } from "../models/spell";

// Base de datos local del navegador (IndexedDB) llamada "grimorio".
export const db = new Dexie("grimorio") as Dexie & {
  characters: EntityTable<Character, "id">;
  spells: EntityTable<Spell, "id">; // hechizos personalizados (los del SRD vienen dentro de la app)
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
db.version(5).stores({ characters: "id, updatedAt", spells: "id, edition" });// Versión 6: personajes al formato 5 (catálogo de clases, aumentos, dotes, dados de golpe).
db.version(6).stores({ characters: "id, updatedAt", spells: "id, edition" }).upgrade(migrateAll);
