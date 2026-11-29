import Dexie, { type EntityTable, type Transaction } from "dexie";
import type { Character } from "../models/character";
import { upgradeToCurrent } from "../models/migrations";

// Base de datos local del navegador (IndexedDB) llamada "grimorio".
export const db = new Dexie("grimorio") as Dexie & {
  characters: EntityTable<Character, "id">;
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
// el resto del personaje se guarda completo de todos modos.
db.version(1).stores({ characters: "id, updatedAt" });
db.version(2).stores({ characters: "id, updatedAt" }).upgrade(migrateAll);
db.version(3).stores({ characters: "id, updatedAt" }).upgrade(migrateAll);
db.version(4).stores({ characters: "id, updatedAt" }).upgrade(migrateAll);