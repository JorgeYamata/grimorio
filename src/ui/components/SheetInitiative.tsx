import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { useCloudState } from "../../cloud/cloudSync";
import { rollInitiative, useInitiative } from "../../cloud/initiativeApi";
import { useTableChanges } from "../../cloud/tableLive";
import { findLinkedTable } from "../../cloud/tablesApi";
import type { Character } from "../../models/character";
import type { GameTable } from "../../models/gameTable";
import { enemyEntries, formatBonus, sortInitiative } from "../../models/initiative";
import { computeStats } from "../../rules/characterStats";
import HitEnemyForm from "../damage/HitEnemyForm";
import { setTargetOptions } from "../combat/attackTarget";
import AttackTargetPicker from "../combat/AttackTargetPicker";
import { useOnlineStatus } from "../pwa/connection";

// En la hoja: si el personaje está en una mesa con combate, tira iniciativa y ve el turno sin salir de aquí.
export default function SheetInitiative({ character }: { character: Character }) {
  const cloud = useCloudState();
  const online = useOnlineStatus();
  const [table, setTable] = useState<GameTable | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const userId = cloud.userId;

  useEffect(() => {
    if (!userId || !online) return;
    let cancelled = false;
    findLinkedTable(userId, character.id)
      .then((found) => {
        if (!cancelled) setTable(found);
      })
      .catch(() => {
        if (!cancelled) setTable(null); // sin la nube o sin permisos: simplemente no se muestra
      });
    return () => {
      cancelled = true;
    };
  }, [userId, online, character.id, reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  if (!userId || !online || !table) return null;
  return <LinkedCombat key={table.id} table={table} userId={userId} character={character} reload={reload} />;
}

interface LinkedCombatProps {
  table: GameTable;
  userId: string;
  character: Character;
  reload: () => void;
}

function LinkedCombat({ table, userId, character, reload }: LinkedCombatProps) {
  useTableChanges(table.id, false, reload); // el DM empieza o termina el combate, o pasa el turno
  const { entries, reload: reloadEntries } = useInitiative(table.id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inCombat = table.initiative_round > 0;
  const sorted = sortInitiative(entries);
  const enemies = inCombat ? enemyEntries(sorted) : [];
  const enemiesKey = enemies.map((entry) => `${entry.id}|${entry.name}|${entry.monster_id ?? ""}`).join(";");

  // Las criaturas a las que puedes atacar, con su CA del bestiario (para decirte si impactas; no se muestra).
  useEffect(() => {
    let alive = true;
    const list = enemies;
    const bestiary = list.some((entry) => entry.monster_id)
      ? import("../../content/srd/monsters").then((module) => module.SRD_MONSTERS)
      : Promise.resolve([]);
    void bestiary.then((monsters) => {
      if (!alive) return;
      setTargetOptions(
        character.id,
        list.map((entry) => ({
          id: entry.id,
          name: entry.name,
          ac: monsters.find((monster) => monster.id === entry.monster_id)?.ac ?? null,
        })),
      );
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- enemiesKey resume la lista
  }, [character.id, enemiesKey]);

  if (!inCombat) return null; // sin combate en la mesa

  const mine = sorted.find((entry) => entry.user_id === userId);
  const current = sorted.find((entry) => entry.id === table.initiative_turn);
  const myTurn = Boolean(mine && current && current.id === mine.id);
  const bonus = computeStats(character).initiative;

  async function handleRoll() {
    setBusy(true);
    setError("");
    try {
      await rollInitiative(table.id, character.name, bonus);
      reloadEntries();
    } catch (rollError) {
      setError(rollError instanceof Error ? rollError.message : "No se pudo tirar.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={myTurn ? "panel sheet-initiative my-turn" : "panel sheet-initiative"}>
      <div className="section-header">
        <h2>Combate en {table.name}</h2>
        <span className="initiative-round">Ronda {table.initiative_round}</span>
      </div>
      {myTurn && <p className="turn-banner">¡Es tu turno!</p>}
      {mine ? (
        <p>
          Tu iniciativa: <strong className="initiative-value">{mine.initiative}</strong>
          {current && !myTurn && (
            <>
              {" "}
              · Turno de <strong>{current.name}</strong>
            </>
          )}
        </p>
      ) : (
        <div className="form-actions">
          <button type="button" className="button button-primary" disabled={busy} onClick={() => void handleRoll()}>
            Tirar iniciativa ({formatBonus(bonus)})
          </button>
        </div>
      )}
      {error && <p className="field-error">{error}</p>}
      <AttackTargetPicker characterId={character.id} />
      <HitEnemyForm enemies={enemies} attackerName={character.name} />
      <p className="hint">
        <Link to={`/mesa/${table.id}`}>Ver el orden completo en la mesa</Link>
      </p>
    </section>
  );
}
