import { describe, expect, it } from "vitest";
import { buildCombatLog, diceOf } from "./combatLog";
import type { EnemyHit } from "./initiative";
import type { PlayerSave } from "./saves";
import type { ShownRoll } from "./tableRoll";

const roll: ShownRoll = {
  id: "r1",
  who: "Ana · Lyra",
  label: "Ataque: Espada larga",
  formula: "1d20+5",
  mode: "advantage",
  result: { terms: [{ sides: 20, sign: 1, rolls: [7, 20], kept: [20] }], modifier: 5, total: 25, natural: 20 },
  secret: false,
  tableId: "t",
  tableName: "Mesa",
  at: "2026-12-26T10:00:03Z",
  mine: false,
};
const hit: EnemyHit = {
  id: "h1",
  table_id: "t",
  entry_id: "e",
  entry_name: "Goblin 2",
  attacker_user: "u1",
  attacker_name: "Lyra",
  amount: 9,
  label: "Espada larga",
  hp_before: 7,
  hp_after: 0,
  created_at: "2026-12-26T10:00:05Z",
};
const save: PlayerSave = {
  id: "s1",
  table_id: "t",
  target_user: "u2",
  character_id: null,
  source: "DM",
  label: "Aliento de fuego",
  ability: "dex",
  dc: 15,
  amount: 20,
  damage_type: "fire",
  half_on_save: true,
  status: "rolled",
  total: 12,
  passed: false,
  damage_taken: 20,
  condition: null,
  created_at: "2026-12-26T10:00:00Z",
  rolled_at: "2026-12-26T10:00:04Z",
};

describe("registro de combate", () => {
  it("junta tiradas, golpes y salvaciones del más nuevo al más viejo", () => {
    const log = buildCombatLog({ rolls: [roll], hits: [hit], saves: [save], nameOf: () => "Borin" });
    expect(log.map((entry) => entry.kind)).toEqual(["hit", "save", "roll"]);
    expect(log[0]).toMatchObject({ who: "Lyra", text: "le hizo 9 a Goblin 2 (Espada larga)", tone: "down" });
    expect(log[0].detail).toBe("PG 7 → 0 · ¡Derrotado!");
    expect(log[1]).toMatchObject({
      who: "Borin",
      text: "Salvación de Destreza contra Aliento de fuego",
      detail: "CD 15 · la falló · recibió 20 de daño",
      total: 12,
      tone: "failed",
    });
    expect(log[2]).toMatchObject({ text: "Ataque: Espada larga", total: 25, tone: "critical" });
  });

  it("no muestra lo limpiado ni las salvaciones sin tirar", () => {
    const pending = { ...save, id: "s2", status: "pending" as const, total: null, rolled_at: null };
    const log = buildCombatLog({
      rolls: [roll],
      hits: [hit],
      saves: [pending],
      nameOf: () => "",
      since: Date.parse("2026-12-26T10:00:04Z"),
    });
    expect(log.map((entry) => entry.id)).toEqual(["hit:h1"]);
  });

  it("desglosa cada dado y tacha el que no cuenta", () => {
    expect(diceOf(roll.result)).toEqual([
      { sides: 20, value: 7, kept: false, negative: false, extreme: null },
      { sides: 20, value: 20, kept: true, negative: false, extreme: "max" },
    ]);
    const damage = {
      terms: [{ sides: 6, sign: 1 as const, rolls: [1, 6, 1], kept: [1, 6, 1] }],
      modifier: 0,
      total: 8,
      natural: null,
    };
    expect(diceOf(damage).every((die) => die.kept)).toBe(true);
  });
});
