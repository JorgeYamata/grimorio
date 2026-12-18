import { useState } from "react";
import { SRD_MONSTERS } from "../../../content/srd/monsters";
import { attackHits, rangeLabel, targetForRoll, targetPlan } from "../../../models/targeting";
import MonsterCard, { type MonsterRollTarget } from "../../components/MonsterCard";
import { roll } from "../../dice/diceStore";

export interface EnemyTarget {
  id: string;
  name: string;
  ac: number | null; // CA del personaje, si el DM puede ver su hoja
}

// Ficha de un enemigo del bestiario dentro de la iniciativa, con a quién ataca.
// Va en su propio archivo para cargarse aparte (el bestiario pesa ~0,5 MB).
export default function EnemySheet({
  monsterId,
  displayName,
  rollTarget,
  targets,
}: {
  monsterId: string;
  displayName: string;
  rollTarget: MonsterRollTarget;
  targets: EnemyTarget[];
}) {
  const [targetId, setTargetId] = useState<string | null>(null);
  const [note, setNoteNow] = useState("");
  // El aviso espera a que el dado termine de rodar, para no adelantar el resultado.
  const setNote = (text: string) => (text ? window.setTimeout(() => setNoteNow(text), 1000) : setNoteNow(""));
  const monster = SRD_MONSTERS.find((entry) => entry.id === monsterId);
  if (!monster) return <p className="muted">No encontré a este monstruo en el bestiario.</p>;

  const target = targets.find((entry) => entry.id === targetId) ?? null;
  const plan = targetPlan(targets.length);

  async function rollTargetDie() {
    if (!plan) return;
    const result = await roll({
      formula: `1d${plan.sides}`,
      label: "¿A quién ataca?",
      characterName: displayName,
      table: rollTarget.table,
      secret: rollTarget.secret,
      online: true,
    });
    if (!result) return;
    const chosen = targets[targetForRoll(plan, result.result.total)];
    setTargetId(chosen.id);
    setNote(`Salió ${result.result.total}: ataca a ${chosen.name}.`);
  }

  const picker = (
    <div className="enemy-target">
      <div className="enemy-target-row">
        <label className="field">
          <span>Ataca a</span>
          <select
            value={targetId ?? ""}
            onChange={(event) => {
              setTargetId(event.target.value || null);
              setNote("");
            }}
          >
            <option value="">Sin elegir</option>
            {targets.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.name}
                {entry.ac !== null ? ` (CA ${entry.ac})` : ""}
              </option>
            ))}
          </select>
        </label>
        {plan && (
          <button type="button" className="button" onClick={() => void rollTargetDie()}>
            Al azar (1d{plan.sides})
          </button>
        )}
      </div>
      {plan && (
        <p className="enemy-target-ranges">
          {targets.map((entry, index) => (
            <span key={entry.id} className={entry.id === targetId ? "chosen" : ""}>
              {rangeLabel(plan, index)}: {entry.name}
            </span>
          ))}
        </p>
      )}
      {targets.length === 0 && <p className="hint">Cuando tus jugadores tiren iniciativa, aquí podrás elegirlos.</p>}
      {note && <p className="enemy-target-note">{note}</p>}
    </div>
  );

  return (
    <MonsterCard
      monster={monster}
      displayName={displayName}
      rollTarget={rollTarget}
      targetName={target?.name ?? null}
      header={picker}
      onRolled={(kind, what, result) => {
        if (kind === "attack" && target) {
          if (target.ac === null) return setNote(`${what}: ${result.result.total} contra ${target.name}.`);
          const hit = attackHits(result.result.total, result.result.natural, target.ac);
          setNote(`${what}: ${result.result.total} contra CA ${target.ac} → ${hit ? "¡Impacta!" : "Falla."}`);
        } else if (kind === "damage" && target) {
          setNote(`${what}: ${result.result.total} a ${target.name}. Que lo reste en su hoja.`);
        }
      }}
    />
  );
}
