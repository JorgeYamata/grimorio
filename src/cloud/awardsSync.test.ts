import "fake-indexeddb/auto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it } from "vitest";
import { createCharacter, getCharacter } from "../db/characterRepository";
import { clearLocalData } from "./syncEngine";
import { receiveAwards } from "./awardsSync";

// Imitación mínima del cliente de Supabase: solo lo que usa receiveAwards.
function fakeClient(data: { members: object[]; tables: object[]; awards: object[]; claimable: Set<string> }) {
  const query = (rows: object[]) => {
    const chain = {
      select: () => chain,
      eq: () => chain,
      is: () => chain,
      order: () => chain,
      then: (resolve: (value: { data: object[]; error: null }) => void) => resolve({ data: rows, error: null }),
    };
    return chain;
  };
  return {
    from: (table: string) =>
      query(table === "table_members" ? data.members : table === "game_tables" ? data.tables : data.awards),
    rpc: async (_name: string, args: { p_award: string }) => {
      const won = data.claimable.delete(args.p_award); // solo el primero que la reclama la gana
      return { data: won ? [{ id: args.p_award }] : [], error: null };
    },
  } as unknown as SupabaseClient;
}

const award = (id: string, characterId: string, extra: object) => ({
  id,
  table_id: "t1",
  user_id: "ana",
  character_id: characterId,
  xp: null,
  payload: null,
  note: "",
  created_at: "2026-12-04T00:00:00Z",
  claimed_at: null,
  ...extra,
});

beforeEach(async () => {
  await clearLocalData();
});

describe("receiveAwards", () => {
  it("suma la XP y el objeto una sola vez, y bloquea la XP del personaje enlazado", async () => {
    const lyra = await createCharacter({ edition: "2014", name: "Lyra", classes: [{ name: "Clériga", level: 1 }] });
    const data = {
      members: [{ table_id: "t1", character_id: lyra.id }],
      tables: [{ id: "t1", name: "La Cripta", dm: "dm" }],
      awards: [
        award("a1", lyra.id, { kind: "xp", xp: 300, note: "Goblins" }),
        award("a2", lyra.id, { kind: "item", payload: { name: "Poción", quantity: 1 } }),
      ],
      claimable: new Set(["a1", "a2"]),
    };

    const received = await receiveAwards(fakeClient(data), "ana");
    expect(received.map((entry) => entry.text)).toEqual(["+300 XP (Goblins)", "Poción"]);

    let updated = await getCharacter(lyra.id);
    expect(updated?.xp).toBe(300);
    expect(updated?.inventory.map((item) => item.name)).toEqual(["Poción"]);
    expect(updated?.dmTable).toEqual({ id: "t1", name: "La Cripta", levelMode: "xp" });

    // Otro dispositivo ya las reclamó: aunque sigan en la lista, no se suman otra vez.
    await receiveAwards(fakeClient(data), "ana");
    updated = await getCharacter(lyra.id);
    expect(updated?.xp).toBe(300);
    expect(updated?.inventory).toHaveLength(1);
  });

  it("una mesa por hitos da inspiración y subidas de nivel, y el personaje sabe que sube por hitos", async () => {
    const lyra = await createCharacter({ edition: "2024", name: "Lyra", classes: [{ name: "Clériga", level: 2 }] });
    const data = {
      members: [{ table_id: "t1", character_id: lyra.id }],
      tables: [{ id: "t1", name: "La Cripta", dm: "dm", level_mode: "milestone" }],
      awards: [
        award("a1", lyra.id, { kind: "inspiration", payload: { amount: 1 } }),
        award("a2", lyra.id, { kind: "level", payload: { levels: 1 }, note: "Fin del capítulo" }),
      ],
      claimable: new Set(["a1", "a2"]),
    };
    const received = await receiveAwards(fakeClient(data), "ana");
    expect(received.map((entry) => entry.text)).toEqual(["Inspiración", "Subir de nivel (hito) (Fin del capítulo)"]);
    const updated = await getCharacter(lyra.id);
    expect(updated?.inspiration).toBe(1);
    expect(updated?.levelUpsAvailable).toBe(1);
    expect(updated?.dmTable).toEqual({ id: "t1", name: "La Cripta", levelMode: "milestone" });
  });

  it("una recompensa de un tipo que esta versión no conoce se salta sin frenar las demás", async () => {
    const lyra = await createCharacter({ edition: "2014", name: "Lyra", classes: [{ name: "Clériga", level: 1 }] });
    const data = {
      members: [],
      tables: [],
      awards: [
        award("a1", lyra.id, { kind: "algo-del-futuro", payload: {} }),
        award("a2", lyra.id, { kind: "xp", xp: 50 }),
      ],
      claimable: new Set(["a1", "a2"]),
    };
    const received = await receiveAwards(fakeClient(data), "ana");
    expect(received.map((entry) => entry.text)).toEqual(["+50 XP"]);
    expect((await getCharacter(lyra.id))?.xp).toBe(50);
  });

  it("si el jugador ya no está en la mesa, se quita el bloqueo", async () => {
    const lyra = await createCharacter({ edition: "2014", name: "Lyra", classes: [{ name: "Clériga", level: 1 }] });
    await receiveAwards(
      fakeClient({
        members: [{ table_id: "t1", character_id: lyra.id }],
        tables: [{ id: "t1", name: "M", dm: "dm" }],
        awards: [],
        claimable: new Set(),
      }),
      "ana",
    );
    expect((await getCharacter(lyra.id))?.dmTable).not.toBeNull();

    await receiveAwards(fakeClient({ members: [], tables: [], awards: [], claimable: new Set() }), "ana");
    expect((await getCharacter(lyra.id))?.dmTable).toBeNull();
  });

  it("deja pendiente lo que es para un personaje que aún no llega a este dispositivo", async () => {
    const data = {
      members: [],
      tables: [],
      awards: [award("a1", "no-existe", { kind: "xp", xp: 50 })],
      claimable: new Set(["a1"]),
    };
    expect(await receiveAwards(fakeClient(data), "ana")).toEqual([]);
    expect(data.claimable.has("a1")).toBe(true); // no se reclamó
  });
});
