import { useEffect, useState } from "react";
import { useCloudState } from "../../../cloud/cloudSync";
import { clearTableRolls, listTableRolls } from "../../../cloud/rollsApi";
import { tableRollToShown, type ShownRoll } from "../../../models/tableRoll";
import { rollsForTable, useDice } from "../../dice/diceStore";

// Tiradas de la mesa: las guardadas más las que llegan en vivo (o que hice yo), sin repetir.
export function useTableRolls(tableId: string, tableName: string, enabled = true, limit = 30) {
  const cloud = useCloudState();
  const dice = useDice();
  const [loaded, setLoaded] = useState<ShownRoll[]>([]);
  const [reloadKey, setReloadKey] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    listTableRolls(tableId)
      .then((rolls) => {
        if (!cancelled) setLoaded(rolls.map((entry) => tableRollToShown(entry, cloud.userId, tableName)));
      })
      .catch((loadError: unknown) => {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : "No se pudieron cargar las tiradas.");
      });
    return () => {
      cancelled = true;
    };
  }, [tableId, tableName, cloud.userId, reloadKey, enabled]);

  const live = enabled ? rollsForTable(dice.history, tableId) : [];
  const seen = new Set<string>();
  const rolls = [...live, ...loaded]
    .filter((entry) => (seen.has(entry.id) ? false : (seen.add(entry.id), true)))
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, limit);

  async function clear() {
    try {
      await clearTableRolls(tableId);
      setLoaded([]);
      setReloadKey((key) => key + 1);
    } catch (clearError) {
      setError(clearError instanceof Error ? clearError.message : "No se pudo limpiar.");
    }
  }

  return { rolls, error, clear };
}
