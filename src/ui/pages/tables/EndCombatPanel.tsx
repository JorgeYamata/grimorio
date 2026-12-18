import { useState } from "react";
import { giveAward } from "../../../cloud/awardsApi";
import { SRD_MONSTERS } from "../../../content/srd/monsters";
import { defeatedSummary, splitXp, type EnemyHp, type InitiativeEntry } from "../../../models/initiative";

export interface CombatPlayer {
  userId: string;
  characterId: string | null;
  name: string;
}

interface EndCombatPanelProps {
  tableId: string;
  entries: InitiativeEntry[];
  hp: Map<string, EnemyHp>;
  players: CombatPlayer[];
  busy: boolean;
  onEnd: () => void; // borra la iniciativa
  onCancel: () => void;
}

// Al terminar el combate: suma la XP de las criaturas derrotadas y la reparte entre los jugadores.
// Trae el bestiario, por eso se carga aparte (lazy).
export default function EndCombatPanel({ tableId, entries, hp, players, busy, onEnd, onCancel }: EndCombatPanelProps) {
  const enemies = entries
    .filter((entry) => !entry.user_id)
    .map((entry) => {
      const monster = entry.monster_id ? SRD_MONSTERS.find((item) => item.id === entry.monster_id) : undefined;
      const life = hp.get(entry.id);
      return { entry, xp: monster?.xp ?? 0, defeated: life ? life.current === 0 : true };
    });
  const [defeated, setDefeated] = useState(() => enemies.filter((enemy) => enemy.defeated).map((e) => e.entry.id));
  const [extra, setExtra] = useState<Record<string, string>>({}); // XP a mano (enemigos sin ficha)
  const linked = players.filter((player) => player.characterId);
  const [chosen, setChosen] = useState(() => linked.map((player) => player.userId));
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");

  const xpOf = (enemy: (typeof enemies)[number]) =>
    enemy.entry.monster_id ? enemy.xp : Math.max(0, Number.parseInt(extra[enemy.entry.id] ?? "", 10) || 0);
  const counted = enemies.filter((enemy) => defeated.includes(enemy.entry.id));
  const total = counted.reduce((sum, enemy) => sum + xpOf(enemy), 0);
  const recipients = linked.filter((player) => chosen.includes(player.userId));
  const each = splitXp(total, recipients.length);

  async function giveAndEnd() {
    setSending(true);
    setMessage("");
    try {
      await giveAward(
        tableId,
        recipients.map((player) => ({ userId: player.userId, characterId: player.characterId! })),
        { kind: "xp", xp: each, note: `Combate: ${defeatedSummary(counted.map((enemy) => enemy.entry.name))}` },
      );
      onEnd();
    } catch (awardError) {
      setMessage(awardError instanceof Error ? awardError.message : "No se pudo dar la XP.");
      setSending(false);
    }
  }

  const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  return (
    <div className="end-combat">
      <h3>Terminar combate</h3>
      {enemies.length === 0 ? (
        <p className="hint">No hubo criaturas en este combate.</p>
      ) : (
        <>
          <p className="hint">Marca las criaturas que cuentan para la XP (derrotadas, rendidas o que huyeron).</p>
          <ul className="end-combat-list">
            {enemies.map((enemy) => (
              <li key={enemy.entry.id}>
                <label className="checkbox">
                  <input
                    type="checkbox"
                    checked={defeated.includes(enemy.entry.id)}
                    onChange={() => setDefeated(toggle(defeated, enemy.entry.id))}
                  />
                  {enemy.entry.name}
                </label>
                {enemy.entry.monster_id ? (
                  <span className="muted">{enemy.xp.toLocaleString("es-MX")} XP</span>
                ) : (
                  <input
                    className="end-combat-xp"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    aria-label={`XP de ${enemy.entry.name}`}
                    placeholder="XP"
                    value={extra[enemy.entry.id] ?? ""}
                    onChange={(event) => setExtra({ ...extra, [enemy.entry.id]: event.target.value })}
                  />
                )}
              </li>
            ))}
          </ul>
        </>
      )}

      {linked.length > 0 && (
        <>
          <p className="hint">Quiénes reciben la XP:</p>
          <div className="spell-target-options">
            {linked.map((player) => (
              <label key={player.userId} className="checkbox">
                <input
                  type="checkbox"
                  checked={chosen.includes(player.userId)}
                  onChange={() => setChosen(toggle(chosen, player.userId))}
                />
                {player.name}
              </label>
            ))}
          </div>
        </>
      )}

      {total > 0 && recipients.length > 0 && (
        <p className="end-combat-total">
          {total.toLocaleString("es-MX")} XP en total → <strong>{each.toLocaleString("es-MX")} XP</strong> para cada uno
        </p>
      )}

      <div className="form-actions">
        <button type="button" className="button" disabled={sending} onClick={onCancel}>
          Cancelar
        </button>
        <button type="button" className="button button-danger" disabled={busy || sending} onClick={onEnd}>
          Terminar sin dar XP
        </button>
        {each > 0 && (
          <button
            type="button"
            className="button button-primary"
            disabled={busy || sending}
            onClick={() => void giveAndEnd()}
          >
            Dar {each.toLocaleString("es-MX")} XP y terminar
          </button>
        )}
      </div>
      {message && <p className="field-error">{message}</p>}
    </div>
  );
}
