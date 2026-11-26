import Dexie, { type EntityTable } from "dexie";
import type { Character } from "../models/character";
import { upgradeToCurrent } from "../models/migrations";

// Base de datos local del navegador (IndexedDB) llamada "grimorio".
export const db = new Dexie("grimorio") as Dexie & {
  characters: EntityTable<Character, "id">;
};

// Aquí solo se listan los campos que sirven para buscar u ordenar (índices);
// el resto del personaje se guarda completo de todos modos.
db.version(1).stores({
  characters: "id, updatedAt",
});

// Versión 2: los personajes guardados se actualizan solos la primera vez que se abre la app.
db.version(2)
  .stores({
    characters: "id, updatedAt",
  })
  .upgrade((transaction) =>
    transaction
      .table("characters")
      .toCollection()
      .modify((character) => {
        Object.assign(character, upgradeToCurrent(character));
      }),
  );