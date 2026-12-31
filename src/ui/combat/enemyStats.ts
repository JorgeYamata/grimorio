import { useEffect, useState } from "react";
import type { EnemySaveResult } from "../../cloud/enemySavesApi";
import type { Ability } from "../../models/character";
import type { InitiativeEntry } from "../../models/initiative";
import { conditionNames } from "../../rules/core/conditionNames";
import type { ConditionId } from "../../rules/core/conditions";

// Lo que la app necesita de una criatura del bestiario para resolver ataques y salvaciones.
// Nunca se muestra al jugador: solo se usa para decidir.
export interface EnemyStats {
  ac: number;
  saves: Record<Ability, number>;
}

const ABILITIES: Ability[] = ["str", "dex", "con", "int", "wis", "cha"];

// entryId → estadísticas (solo las criaturas que vienen del bestiario). Carga el bestiario aparte.
export function useEnemyStats(entries: InitiativeEntry[]): Map<string, EnemyStats> | null {
  const key = entries.map((entry) => `${entry.id}|${entry.monster_id ?? ""}`).join(";");
  const [state, setState] = useState<{ key: string; stats: Map<string, EnemyStats> } | null>(null);

  useEffect(() => {
    let alive = true;
    const list = entries.filter((entry) => entry.monster_id);
    const load = list.length ? import("../../content/srd/monsters") : Promise.resolve(null);
    void load.then((module) => {
      if (!alive) return;
      const stats = new Map<string, EnemyStats>();
      for (const entry of list) {
        const monster = module?.SRD_MONSTERS.find((item) => item.id === entry.monster_id);
        if (!monster) continue;
        const saves = Object.fromEntries(
          ABILITIES.map((ability) => [ability, module!.monsterSaveBonus(monster, ability)]),
        ) as Record<Ability, number>;
        stats.set(entry.id, { ac: monster.ac, saves });
      }
      setState({ key, stats });
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- key resume la lista
  }, [key]);

  return state?.key === key ? state.stats : null;
}

// "Goblin falla (9): queda Aturdido. Goblin 2 la supera (15)."
export function describeSaveResults(results: EnemySaveResult[], conditions: string[]): string {
  if (results.length === 0) return "Esas criaturas ya no están en el combate.";
  const names = conditions.map((id) => conditionNames[id as ConditionId] ?? id).join(" y ");
  return results
    .map((result) => {
      const damage = result.damage ? `, recibe ${result.damage} de daño` : result.damage === 0 ? ", sin daño" : "";
      if (result.passed) return `${result.name} supera la salvación (${result.total})${damage}.`;
      return `${result.name} falla la salvación (${result.total})${damage}${names ? `: queda ${names.toLowerCase()}` : ""}.`;
    })
    .join(" ");
}
