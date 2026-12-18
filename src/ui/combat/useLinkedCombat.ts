import { useCallback, useEffect, useState } from "react";
import { useCloudState } from "../../cloud/cloudSync";
import { useInitiative } from "../../cloud/initiativeApi";
import { useTableChanges } from "../../cloud/tableLive";
import { findLinkedTable, getTableDetails } from "../../cloud/tablesApi";
import type { Character } from "../../models/character";
import type { GameTable, TableMember } from "../../models/gameTable";
import { sortInitiative, type InitiativeEntry } from "../../models/initiative";
import { useOnlineStatus } from "../pwa/connection";

export interface LinkedCombat {
  userId: string;
  table: GameTable;
  members: TableMember[];
  entries: InitiativeEntry[]; // ya ordenados
  inCombat: boolean;
  reloadEntries: () => void;
}

// La mesa a la que está enlazado este personaje, con su iniciativa en vivo. null si no está en ninguna.
export function useLinkedCombat(character: Character): LinkedCombat | null {
  const cloud = useCloudState();
  const online = useOnlineStatus();
  const userId = cloud.userId;
  const [table, setTable] = useState<GameTable | null>(null);
  const [members, setMembers] = useState<TableMember[]>([]);
  const [reloadKey, setReloadKey] = useState(0);
  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  useEffect(() => {
    if (!userId || !online) return;
    let cancelled = false;
    findLinkedTable(userId, character.id)
      .then(async (found) => {
        const details = found ? await getTableDetails(found.id) : null;
        if (cancelled) return;
        setTable(details?.table ?? null);
        setMembers(details?.members ?? []);
      })
      .catch(() => {
        if (!cancelled) setTable(null); // sin la nube o sin permisos: no hay combate que mostrar
      });
    return () => {
      cancelled = true;
    };
  }, [userId, online, character.id, reloadKey]);

  useTableChanges(table?.id ?? "", false, reload); // el DM empieza o termina el combate, alguien entra o sale
  const { entries, reload: reloadEntries } = useInitiative(table?.id ?? "");

  if (!userId || !online || !table) return null;
  return {
    userId,
    table,
    members,
    entries: sortInitiative(entries),
    inCombat: table.initiative_round > 0,
    reloadEntries,
  };
}
