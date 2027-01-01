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
import DeathSaveButton from "../combat/DeathSaveButton";
import { turnStoodKey } from "../../models/battleMap";
import { toggleCondition } from "../../rules/core/conditions";
import { updateCharacter } from "../../db/characterRepository";
import { deathState } from "../../rules/core/hitPoints";
import { setTargetOptions } from "../combat/attackTarget";
import { useEnemyStats } from "../combat/enemyStats";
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

  const myEntryId = entries.find((entry) => entry.user_id === userId)?.id ?? null;
  // Las criaturas a las que puedes atacar, con su CA y salvaciones del bestiario (para decidir; no se muestran).
  const stats = useEnemyStats(enemies);
  useEffect(() => {
    if (!stats) return;
    setTargetOptions(
      character.id,
      enemies.map((entry) => ({
        id: entry.id,
        name: entry.name,
        ac: stats.get(entry.id)?.ac ?? null,
        saves: stats.get(entry.id)?.saves ?? null,
      })),
      table.show_hits,
      myEntryId,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- enemiesKey resume la lista
  }, [character.id, enemiesKey, stats, table.show_hits, myEntryId]);

  if (!inCombat) return null; // sin combate en la mesa

  const mine = sorted.find((entry) => entry.user_id === userId);
  const current = sorted.find((entry) => entry.id === table.initiative_turn);
  const myTurn = Boolean(mine && current && current.id === mine.id);
  const bonus = computeStats(character).initiative;
  const deathRolledKey = table.initiative_turn
    ? `grimorio:muerte:${table.id}:${table.initiative_round}:${table.initiative_turn}`
    : null;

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
      {myTurn && character.combat.hpCurrent > 0 && character.combat.conditions.includes("prone") && (
        // Derribado: levantarse quita el estado y gasta la mitad de tu velocidad (el mapa lo descuenta).
        <div className="death-turn stand-up">
          <p>
            <strong>Estás derribado.</strong> Levantarte cuesta la mitad de tu velocidad.
          </p>
          <button
            type="button"
            className="button"
            onClick={() => {
              if (table.initiative_turn) {
                writeFlag(turnStoodKey(table.id, table.initiative_round, table.initiative_turn));
              }
              void updateCharacter(character.id, {
                combat: { ...character.combat, conditions: toggleCondition(character.combat.conditions, "prone") },
              });
            }}
          >
            Levantarse
          </button>
        </div>
      )}
      {myTurn && deathState(character.combat) === "dying" && (
        // A 0 PG, al empezar su turno tira la salvación contra la muerte (una vez por turno).
        <div className="death-turn">
          {deathRolledKey && readFlag(deathRolledKey) ? (
            <p className="hint">Ya tiraste tu salvación contra la muerte en este turno.</p>
          ) : (
            <p>
              <strong>Estás a 0 PG.</strong> Tira tu salvación contra la muerte.
            </p>
          )}
          <DeathSaveButton
            character={character}
            onRolled={() => {
              if (deathRolledKey) writeFlag(deathRolledKey);
            }}
          />
        </div>
      )}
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
      {/* El daño de armas y conjuros se aplica desde los dados; esto queda para lo que se escribe a mano. */}
      <details className="manual-damage">
        <summary>Aplicar daño a mano</summary>
        <HitEnemyForm enemies={enemies} attackerName={character.name} />
      </details>
      <p className="hint">
        <Link to={`/mesa/${table.id}`}>Ver el orden completo en la mesa</Link>
      </p>
    </section>
  );
}

// Recordar en el aparato que ya tiró la salvación contra la muerte en este turno.
function readFlag(key: string): boolean {
  try {
    return window.localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

function writeFlag(key: string) {
  try {
    window.localStorage.setItem(key, "1");
  } catch {
    // sin almacenamiento: solo dura mientras la página siga abierta
  }
}
