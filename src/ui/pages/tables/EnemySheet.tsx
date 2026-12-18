import { useState } from "react";
import { sendDamage } from "../../../cloud/damageApi";
import { SRD_MONSTERS } from "../../../content/srd/monsters";
import { attackHits, rangeLabel, targetForRoll, targetPlan } from "../../../models/targeting";
import MonsterCard, { type MonsterRollTarget } from "../../components/MonsterCard";
import AskPlayerSave, { type SaveAskPreset } from "./AskPlayerSave";
import { roll } from "../../dice/diceStore";

export interface EnemyTarget {
  id: string; // usuario del jugador
  name: string;
  ac: number | null; // CA del personaje, si el DM puede ver su hoja
  characterId: string | null; // su personaje en la mesa (para restarle el daño)
}

interface DamageDraft {
  targetId: string;
  label: string;
  amount: number;
  damageType: string | null;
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
  const [damage, setDamage] = useState<DamageDraft | null>(null);
  const [sending, setSending] = useState(false);
  const [askSave, setAskSave] = useState<SaveAskPreset | null>(null);
  const [note, setNoteNow] = useState("");
  // El aviso espera a que el dado termine de rodar, para no adelantar el resultado.
  const setNote = (text: string) => (text ? window.setTimeout(() => setNoteNow(text), 1000) : setNoteNow(""));
  const monster = SRD_MONSTERS.find((entry) => entry.id === monsterId);
  if (!monster) return <p className="muted">No encontré a este monstruo en el bestiario.</p>;

  const target = targets.find((entry) => entry.id === targetId) ?? null;
  const damageTarget = damage ? targets.find((entry) => entry.id === damage.targetId) : undefined;

  async function handleSend(multiplier: number) {
    if (!damage || !damageTarget) return;
    const amount = Math.floor(damage.amount * multiplier);
    setDamage(null);
    if (amount <= 0) return setNote(`${damageTarget.name} no recibe daño.`);
    setSending(true);
    try {
      await sendDamage({
        tableId: rollTarget.table.id,
        targetUser: damageTarget.id,
        characterId: damageTarget.characterId,
        source: displayName,
        label: damage.label,
        amount,
        damageType: damage.damageType,
      });
      setNoteNow(`Enviado: ${damageTarget.name} recibe ${amount} de daño. Su hoja se actualiza sola.`);
    } catch (sendError) {
      setNoteNow(sendError instanceof Error ? sendError.message : "No se pudo mandar el daño.");
    } finally {
      setSending(false);
    }
  }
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
      {askSave && (
        <div className="damage-send">
          <div className="section-header">
            <p>
              <strong>{askSave.label}</strong>: ¿a quién le pides la salvación?
            </p>
            <button type="button" className="button small" aria-label="Cerrar" onClick={() => setAskSave(null)}>
              ✕
            </button>
          </div>
          <AskPlayerSave
            key={askSave.label}
            table={rollTarget.table}
            targets={targets.map((entry) => ({ id: entry.id, name: entry.name, characterId: entry.characterId }))}
            secret={rollTarget.secret}
            preset={askSave}
          />
        </div>
      )}
      {damage && damageTarget && (
        <div className="damage-send">
          <p>
            ¿Aplicar a <strong>{damageTarget.name}</strong>?
          </p>
          <div className="damage-send-actions">
            <button
              type="button"
              className="button small button-primary"
              disabled={sending}
              onClick={() => void handleSend(1)}
            >
              Completo ({damage.amount})
            </button>
            <button type="button" className="button small" disabled={sending} onClick={() => void handleSend(0.5)}>
              Mitad ({Math.floor(damage.amount / 2)})
            </button>
            <button type="button" className="button small" disabled={sending} onClick={() => void handleSend(0)}>
              Nada
            </button>
          </div>
          {!damageTarget.characterId && (
            <p className="hint">Este jugador no tiene personaje enlazado en la mesa: no se le puede restar.</p>
          )}
        </div>
      )}
    </div>
  );

  return (
    <MonsterCard
      monster={monster}
      displayName={displayName}
      rollTarget={rollTarget}
      targetName={target?.name ?? null}
      header={picker}
      onAskSave={(action, save, damageInfo) =>
        setAskSave({
          source: displayName,
          label: action,
          ability: save.ability,
          dc: save.dc,
          halfOnSave: save.halfOnSave,
          formula: damageInfo?.formula ?? null,
          damageType: damageInfo?.type || null,
          condition: save.condition,
        })
      }
      onRolled={(kind, what, result, detail) => {
        if (kind === "attack" && target) {
          if (target.ac === null) return setNote(`${what}: ${result.result.total} contra ${target.name}.`);
          const hit = attackHits(result.result.total, result.result.natural, target.ac);
          setNote(`${what}: ${result.result.total} contra CA ${target.ac} → ${hit ? "¡Impacta!" : "Falla."}`);
        } else if (kind === "damage" && target) {
          setNote(`${what}: ${result.result.total} a ${target.name}.`);
          // Después de que rueda el dado, ofrece mandar el daño a su hoja.
          const damageType = detail.split(" ").slice(1).join(" ") || null;
          const action = what.replace(/ \(daño\)$/, "");
          window.setTimeout(
            () => setDamage({ targetId: target.id, label: action, amount: result.result.total, damageType }),
            1000,
          );
        }
      }}
    />
  );
}
