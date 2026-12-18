import { useState } from "react";
import { playerDamageEnemy } from "../../cloud/initiativeApi";
import type { InitiativeEntry } from "../../models/initiative";
import { useDice } from "../dice/diceStore";
import { lastDamageRoll } from "./lastDamage";

interface HitEnemyFormProps {
  enemies: InitiativeEntry[];
  attackerName: string; // nombre del personaje que ataca
}

// El jugador elige a qué criatura del DM le hizo daño. Sus PG bajan en el servidor sin que él los vea.
export default function HitEnemyForm({ enemies, attackerName }: HitEnemyFormProps) {
  const dice = useDice();
  const last = lastDamageRoll(dice.history);
  const [enemyId, setEnemyId] = useState("");
  const [amount, setAmount] = useState("");
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  if (enemies.length === 0) return null;
  const enemy = enemies.find((entry) => entry.id === enemyId);
  const value = Number.parseInt(amount, 10);

  async function handleHit() {
    if (!enemy || !(value > 0)) return;
    setBusy(true);
    setMessage("");
    try {
      await playerDamageEnemy(enemy.id, value, label.trim(), attackerName);
      setMessage(`Le hiciste ${value} de daño a ${enemy.name}. Tu DM lleva sus PG.`);
      setAmount("");
      setLabel("");
    } catch (hitError) {
      setMessage(hitError instanceof Error ? hitError.message : "No se pudo aplicar el daño.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="hit-enemy">
      <h3>Dañar a una criatura</h3>
      <div className="hit-enemy-fields">
        <label className="field">
          <span>Criatura</span>
          <select value={enemyId} onChange={(event) => setEnemyId(event.target.value)}>
            <option value="">Elige…</option>
            {enemies.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Daño</span>
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={999}
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
        </label>
        <label className="field">
          <span>Con qué (opcional)</span>
          <input
            value={label}
            maxLength={60}
            placeholder="Ej. Espada larga"
            onChange={(event) => setLabel(event.target.value)}
          />
        </label>
      </div>
      <div className="form-actions">
        {last && (
          <button
            type="button"
            className="button small"
            onClick={() => {
              setAmount(String(last.amount));
              setLabel(last.label);
            }}
          >
            Usar mi último daño ({last.amount}, {last.label})
          </button>
        )}
        <button
          type="button"
          className="button button-primary"
          disabled={busy || !enemy || !(value > 0)}
          onClick={() => void handleHit()}
        >
          Aplicar daño
        </button>
      </div>
      {message && <p className="hint">{message}</p>}
    </div>
  );
}
