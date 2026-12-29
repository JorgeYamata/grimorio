import { db, getMeta, setMeta, type SyncedTable } from "../db/database";
import type { Character } from "../models/character";
import { migrateCharacter } from "../models/migrations";
import { spellSchema, type Spell } from "../models/spell";
import { customSubclassSchema, type CustomSubclass } from "../models/subclass";
import { customFeatSchema, type CustomFeat } from "../models/customFeat";
import { customItemSchema, type CustomItem } from "../models/customItem";
import { planSync } from "./syncPlan";

// Lo que la sincronización necesita de la nube. Supabase lo implementa en cloudRemote.ts;
// las pruebas usan una versión en memoria, sin internet.
export interface RemoteRow {
  id: string;
  updatedAt: string;
  data: unknown;
}

export interface Remote {
  list(table: SyncedTable): Promise<RemoteRow[]>;
  upsert(table: SyncedTable, rows: RemoteRow[]): Promise<void>;
  remove(table: SyncedTable, ids: string[]): Promise<void>;
}

export interface SyncResult {
  uploaded: number;
  downloaded: number;
  deletedRemote: number;
  errors: string[];
}

export const META_OWNER = "cloud.owner"; // cuenta con la que se sincronizó este dispositivo
export const META_LAST_SYNC = "cloud.lastSync";

// ¿Los datos de este dispositivo pertenecen a otra cuenta? (para no mezclar personajes de dos personas)
export async function belongsToAnotherAccount(userId: string): Promise<boolean> {
  const owner = await getMeta(META_OWNER);
  return owner !== undefined && owner !== userId;
}

export async function syncAll(remote: Remote, userId: string): Promise<SyncResult> {
  if (await belongsToAnotherAccount(userId)) {
    throw new Error("Este dispositivo tiene datos de otra cuenta. Bórralos o inicia sesión con esa cuenta.");
  }
  const result: SyncResult = { uploaded: 0, downloaded: 0, deletedRemote: 0, errors: [] };

  await syncTable<Character>(remote, "characters", result, {
    readLocal: () => db.characters.toArray(),
    version: (character) => character.updatedAt,
    parse: (data) => migrateCharacter(data),
    writeLocal: async (characters) => {
      await db.characters.bulkPut(characters);
    },
  });

  await syncTable<Spell>(remote, "spells", result, {
    readLocal: () => db.spells.toArray(),
    version: (spell) => spell.updatedAt ?? "",
    parse: (data) => spellSchema.parse(data),
    writeLocal: async (spells) => {
      await db.spells.bulkPut(spells);
    },
  });

  // Si la tabla aún no existe en Supabase (falta correr supabase/subclases.sql), lo demás se sincroniza igual.
  try {
    await syncTable<CustomSubclass>(remote, "subclasses", result, {
      readLocal: () => db.subclasses.toArray(),
      version: (subclass) => subclass.updatedAt,
      parse: (data) => customSubclassSchema.parse(data),
      writeLocal: async (subclasses) => {
        await db.subclasses.bulkPut(subclasses);
      },
    });
  } catch (error) {
    result.errors.push(`Subclases: ${errorText(error)}`);
  }

  // Igual con las dotes de los paquetes (supabase/dotes.sql).
  try {
    await syncTable<CustomFeat>(remote, "feats", result, {
      readLocal: () => db.feats.toArray(),
      version: (feat) => feat.updatedAt,
      parse: (data) => customFeatSchema.parse(data),
      writeLocal: async (feats) => {
        await db.feats.bulkPut(feats);
      },
    });
  } catch (error) {
    result.errors.push(`Dotes: ${errorText(error)}`);
  }

  // Y los objetos de los paquetes (supabase/objetos.sql).
  try {
    await syncTable<CustomItem>(remote, "items", result, {
      readLocal: () => db.items.toArray(),
      version: (item) => item.updatedAt,
      parse: (data) => customItemSchema.parse(data),
      writeLocal: async (items) => {
        await db.items.bulkPut(items);
      },
    });
  } catch (error) {
    result.errors.push(`Objetos: ${errorText(error)}`);
  }

  await setMeta(META_OWNER, userId);
  await setMeta(META_LAST_SYNC, new Date().toISOString());
  return result;
}

const TABLE_LABELS: Record<SyncedTable, string> = {
  characters: "Personaje",
  spells: "Hechizo",
  subclasses: "Subclase",
  feats: "Dote",
  items: "Objeto",
};

interface TableAdapter<T extends { id: string }> {
  readLocal: () => Promise<T[]>;
  version: (item: T) => string;
  parse: (data: unknown) => T;
  writeLocal: (items: T[]) => Promise<void>;
}

async function syncTable<T extends { id: string }>(
  remote: Remote,
  table: SyncedTable,
  result: SyncResult,
  adapter: TableAdapter<T>,
) {
  const [local, remoteRows, tombstones] = await Promise.all([
    adapter.readLocal(),
    remote.list(table),
    db.tombstones.where("table").equals(table).toArray(),
  ]);
  const deletedHere = new Set(tombstones.map((tombstone) => tombstone.id));
  const plan = planSync(
    local.map((item) => ({ id: item.id, updatedAt: adapter.version(item) })),
    remoteRows.map((row) => ({ id: row.id, updatedAt: row.updatedAt })),
    deletedHere,
  );

  // Subir
  const localById = new Map(local.map((item) => [item.id, item]));
  const toUpload = plan.upload.map((id) => localById.get(id)!);
  if (toUpload.length > 0) {
    await remote.upsert(
      table,
      toUpload.map((item) => ({ id: item.id, updatedAt: adapter.version(item), data: item })),
    );
    result.uploaded += toUpload.length;
  }

  // Bajar (cada registro se valida; uno dañado no detiene a los demás)
  const remoteById = new Map(remoteRows.map((row) => [row.id, row]));
  const downloaded: T[] = [];
  for (const id of plan.download) {
    try {
      downloaded.push(adapter.parse(remoteById.get(id)!.data));
    } catch (error) {
      result.errors.push(`${TABLE_LABELS[table]} ${id}: ${errorText(error)}`);
    }
  }
  if (downloaded.length > 0) {
    await adapter.writeLocal(downloaded);
    result.downloaded += downloaded.length;
  }

  // Borrar en la nube lo que se borró aquí, y olvidar esas lápidas
  if (plan.deleteRemote.length > 0) {
    await remote.remove(table, plan.deleteRemote);
    result.deletedRemote += plan.deleteRemote.length;
  }
  const handled = tombstones.filter(
    (tombstone) => !remoteById.has(tombstone.id) || plan.deleteRemote.includes(tombstone.id),
  );
  await db.tombstones.bulkDelete(handled.map((tombstone) => tombstone.key));
}

// Al cambiar de cuenta en el mismo dispositivo: borra todo lo local para no mezclar personajes.
export async function clearLocalData(): Promise<void> {
  await db.transaction(
    "rw",
    [db.characters, db.spells, db.subclasses, db.feats, db.items, db.sharedPacks, db.tombstones, db.meta],
    async () => {
      await Promise.all([
        db.characters.clear(),
        db.spells.clear(),
        db.subclasses.clear(),
        db.feats.clear(),
        db.items.clear(),
        db.sharedPacks.clear(),
        db.tombstones.clear(),
        db.meta.clear(),
      ]);
    },
  );
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message.slice(0, 200) : "datos inválidos";
}
