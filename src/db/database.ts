import Dexie, { type EntityTable } from "dexie";
import type { Character } from "../models/character";

// Base de datos local del navegador (IndexedDB) llamada "grimorio".
export const db = new Dexie("grimorio") as Dexie & {
  characters: EntityTable<Character, "id">;
};

// Versión 1 de la estructura. Aquí solo se listan los campos que sirven para buscar
// u ordenar (índices); el resto del personaje se guarda completo de todos modos.
db.version(1).stores({
  characters: "id, updatedAt",
});