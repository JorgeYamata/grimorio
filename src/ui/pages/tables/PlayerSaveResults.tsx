import { useState } from "react";
import { sendDamage } from "../../../cloud/damageApi";
import { setSaveDamageTaken } from "../../../cloud/playerSavesApi";
import { damageAfterSave, type PlayerSave } from "../../../models/saves";
import { abilityLabels, conditionLabels } from "../../labels";

interface PlayerSaveResultsProps {
  tableId: string;
  saves: PlayerSave[];
  nameOf: (userId: string) => string;
  onClear: () => void;
}

const conditionName = (id: string) => conditionLabels[id as keyof typeof conditionLabels] ?? id;

// Las filas de una misma petición (mismo aliento, misma trampa) se insertan juntas.
const groupKey = (save: PlayerSave) => `${save.source}|${save.label}|${save.ability}|${save.dc}|${save.created_at}`;

// Solo el DM: resultados de las salvaciones que pidió. Si la pidió sin daño, aquí puede aplicarlo después
// (completo a quien falló, la mitad o nada a quien la superó).
export default function PlayerSaveResults({ tableId, saves, nameOf, onClear }: PlayerSaveResultsProps) {
  const groups: PlayerSave[][] = [];
  for (const save of saves) {
    const group = groups.find((entries) => groupKey(entries[0]) === groupKey(save));
    if (group) group.push(save);
    else groups.push([save]);
  }

  return (
    <div className="enemy-hits">
      <div className="section-header">
        <h3>Salvaciones de tus jugadores</h3>
        <button type="button" className="button small" onClick={onClear}>
          Limpiar
        </button>
      </div>
      {groups.map((group) => (
        <SaveGroup key={groupKey(group[0])} tableId={tableId} group={group} nameOf={nameOf} />
      ))}
    </div>
  );
}

function SaveGroup({
  tableId,
  group,
  nameOf,
}: {
  tableId: string;
  group: PlayerSave[];
  nameOf: (id: string) => string;
}) {
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const first = group[0];
  const what = `${abilityLabels[first.ability].short} CD ${first.dc}${first.label ? ` (${first.label})` : ""}`;
  const rolled = group.filter((save) => save.status === "rolled" && save.total !== null);
  // Se pidió sin daño, ya tiraron y todavía no se aplicó nada.
  const needsDamage =
    first.amount === null && rolled.length > 0 && group.every((save) => !save.damage_taken) && !message;
  const amountValue = Number.parseInt(amount, 10);

  async function applyDamage() {
    setBusy(true);
    try {
      const parts: string[] = [];
      for (const save of rolled) {
        const damage = damageAfterSave(amountValue, save.half_on_save, Boolean(save.passed));
        if (damage > 0) {
          await sendDamage({
            tableId,
            targetUser: save.target_user,
            characterId: save.character_id,
            source: save.source,
            label: save.label,
            amount: damage,
            damageType: save.damage_type,
          });
          await setSaveDamageTaken(save.id, damage);
        }
        parts.push(`${nameOf(save.target_user)}: ${damage}`);
      }
      setMessage(`Daño aplicado. ${parts.join(" · ")}`);
    } catch (applyError) {
      setMessage(applyError instanceof Error ? applyError.message : "No se pudo aplicar el daño.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="save-group">
      <ul>
        {group.map((save) => (
          <li key={save.id}>
            <strong>{nameOf(save.target_user)}</strong> · {what}:{" "}
            {save.status === "pending" || save.total === null ? (
              <span className="muted">esperando su tirada…</span>
            ) : (
              <span className={save.passed ? "save-ok" : "save-fail"}>
                {save.total} {save.passed ? "✓ superó" : "✗ falló"}
                {save.damage_taken ? ` → ${save.damage_taken} de daño` : ""}
                {!save.passed && save.condition ? ` · queda ${conditionName(save.condition).toLowerCase()}` : ""}
              </span>
            )}
          </li>
        ))}
      </ul>
      {needsDamage && (
        <div className="save-late-damage">
          <label className="field">
            <span>¿Hizo daño? Escríbelo</span>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={999}
              value={amount}
              placeholder="Daño total"
              onChange={(event) => setAmount(event.target.value)}
            />
          </label>
          <button
            type="button"
            className="button button-primary"
            disabled={busy || !(amountValue > 0)}
            onClick={() => void applyDamage()}
          >
            Aplicar ({first.half_on_save ? "mitad a quien la superó" : "nada a quien la superó"})
          </button>
        </div>
      )}
      {message && <p className="hint">{message}</p>}
    </div>
  );
}
