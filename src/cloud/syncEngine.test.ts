import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { createCharacter, deleteForever, getCharacter, moveToTrash, updateCharacter } from "../db/characterRepository";
import { db, type SyncedTable } from "../db/database";
import { createCustomSpell } from "../db/spellRepository";
import { clearLocalData, syncAll, type Remote, type RemoteRow } from "./syncEngine";

// Una "nube" falsa en memoria: se comporta como Supabase para lo que necesita la sincronización.
function memoryRemote(): Remote & { rows: Record<SyncedTable, Map<string, RemoteRow>> } {
  const rows = {
    characters: new Map<string, RemoteRow>(),
    spells: new Map<string, RemoteRow>(),
    subclasses: new Map<string, RemoteRow>(),
    feats: new Map<string, RemoteRow>(),
    items: new Map<string, RemoteRow>(),
  };
  return {
    rows,
    async list(table) {
      return [...rows[table].values()].map((row) => structuredClone(row));
    },
    async upsert(table, newRows) {
      for (const row of newRows) rows[table].set(row.id, structuredClone(row));
    },
    async remove(table, ids) {
      for (const id of ids) rows[table].delete(id);
    },
  };
}

const input = { edition: "2024" as const, name: "Elara", classes: [{ name: "Paladín", level: 1 }] };

beforeEach(async () => {
  await clearLocalData();
});

describe("syncAll", () => {
  it("sube los personajes y hechizos de este dispositivo", async () => {
    const remote = memoryRemote();
    const elara = await createCharacter(input);
    await createCustomSpell({
      edition: "2024",
      name: "Chispa",
      level: 0,
      school: "evocation",
      castingTime: "1 acción",
      range: "60 pies",
      components: { verbal: true, somatic: false, material: false },
      duration: "Instantánea",
      concentration: false,
      ritual: false,
      classes: ["wizard"],
      description: "",
    });

    const result = await syncAll(remote, "jorge");
    expect(result.uploaded).toBe(2);
    expect(remote.rows.characters.get(elara.id)).toBeDefined();
    expect(remote.rows.spells.size).toBe(1);
  });

  it("en otro dispositivo baja lo de la nube (simulado borrando lo local)", async () => {
    const remote = memoryRemote();
    const elara = await createCharacter(input);
    await syncAll(remote, "jorge");

    await clearLocalData(); // "otro dispositivo" vacío
    const result = await syncAll(remote, "jorge");
    expect(result.downloaded).toBe(1);
    expect((await getCharacter(elara.id))?.name).toBe("Elara");
  });

  it("un cambio hecho en otro dispositivo llega a este", async () => {
    const remote = memoryRemote();
    const elara = await createCharacter(input);
    await syncAll(remote, "jorge");

    // Otro dispositivo cambió el nombre más tarde:
    const row = remote.rows.characters.get(elara.id)!;
    const later = "2099-01-01T00:00:00.000Z";
    remote.rows.characters.set(elara.id, {
      ...row,
      updatedAt: later,
      data: { ...(row.data as object), name: "Elara la Valiente", updatedAt: later },
    });

    await syncAll(remote, "jorge");
    expect((await getCharacter(elara.id))?.name).toBe("Elara la Valiente");
  });

  it("mandar a la papelera se sincroniza como un cambio normal", async () => {
    const remote = memoryRemote();
    const elara = await createCharacter(input);
    await syncAll(remote, "jorge");
    await moveToTrash(elara.id);
    await syncAll(remote, "jorge");
    expect((remote.rows.characters.get(elara.id)!.data as { deletedAt: string | null }).deletedAt).not.toBeNull();
  });

  it("borrar para siempre lo borra también de la nube", async () => {
    const remote = memoryRemote();
    const elara = await createCharacter(input);
    await syncAll(remote, "jorge");
    await moveToTrash(elara.id);
    await deleteForever(elara.id);

    const result = await syncAll(remote, "jorge");
    expect(result.deletedRemote).toBe(1);
    expect(remote.rows.characters.has(elara.id)).toBe(false);
    expect(await db.tombstones.count()).toBe(0);
  });

  it("no mezcla datos si el dispositivo se sincronizó con otra cuenta", async () => {
    const remote = memoryRemote();
    await createCharacter(input);
    await syncAll(remote, "jorge");
    await expect(syncAll(memoryRemote(), "otra-persona")).rejects.toThrow(/otra cuenta/);
  });

  it("los cambios locales más nuevos ganan", async () => {
    const remote = memoryRemote();
    const elara = await createCharacter(input);
    await syncAll(remote, "jorge");
    await new Promise((resolve) => setTimeout(resolve, 5));
    await updateCharacter(elara.id, { name: "Elara editada aquí" });

    const result = await syncAll(remote, "jorge");
    expect(result.uploaded).toBe(1);
    expect((remote.rows.characters.get(elara.id)!.data as { name: string }).name).toBe("Elara editada aquí");
  });
});
