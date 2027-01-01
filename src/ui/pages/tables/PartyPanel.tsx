import { useState } from "react";
import { deathState } from "../../../rules/core/hitPoints";
import { sendDamage } from "../../../cloud/damageApi";
import type { Character } from "../../../models/character";
import { hpPercent, hpState, summarizeCharacter, type TableMember } from "../../../models/gameTable";
import { characterSubtitle, conditionLabels } from "../../labels";

interface PartyPanelProps {
  tableId: string;
  members: TableMember[];
  characters: Map<string, Character>;
  online: Set<string>;
}

// Vista rápida del DM: PG, CA y estados de todo el grupo, actualizada en vivo.
export default function PartyPanel({ tableId, members, characters, online }: PartyPanelProps) {
  const connected = members.filter((member) => online.has(member.user_id)).length;

  return (
    <div className="panel party-panel">
      <div className="section-header">
        <h2>El grupo</h2>
        <span className="muted">
          {connected} de {members.length} conectados
        </span>
      </div>
      {members.length === 0 ? (
        <p className="muted">Todavía no se une nadie. Invítalos con el botón de WhatsApp de abajo.</p>
      ) : (
        <ul className="party-list">
          {members.map((member) => (
            <PartyRow
              key={member.user_id}
              tableId={tableId}
              member={member}
              character={characters.get(member.user_id)}
              isOnline={online.has(member.user_id)}
            />
          ))}
        </ul>
      )}
      <p className="hint">Se actualiza solo cuando un jugador cambia su hoja (tarda unos segundos en llegar).</p>
    </div>
  );
}

function PartyRow({
  tableId,
  member,
  character,
  isOnline,
}: {
  tableId: string;
  member: TableMember;
  character?: Character;
  isOnline: boolean;
}) {
  const dot = (
    <span
      className={isOnline ? "presence-dot online" : "presence-dot"}
      title={isOnline ? "Conectado" : "Sin conexión"}
      aria-label={isOnline ? "Conectado" : "Sin conexión"}
    />
  );

  if (!character) {
    return (
      <li className="party-row party-row-empty">
        <div className="party-who">
          {dot}
          <div>
            <strong>{member.display_name}</strong>
            <p className="muted">
              {member.character_id ? "Su personaje aún no se sube a la nube." : "Sin personaje todavía."}
            </p>
          </div>
        </div>
      </li>
    );
  }

  const summary = summarizeCharacter(character);
  const state = hpState(summary.hpCurrent, summary.hpMax);
  const conditions = [
    ...summary.conditions.map((condition) => conditionLabels[condition as keyof typeof conditionLabels] ?? condition),
    summary.exhaustion > 0 ? `Agotamiento ${summary.exhaustion}` : "",
  ].filter(Boolean);

  return (
    <li className={`party-row hp-${state}`}>
      <div className="party-who">
        {dot}
        <div>
          <strong>{summary.name}</strong>
          <p className="muted">
            {member.display_name} · {characterSubtitle(character)}
          </p>
        </div>
      </div>
      <div className="party-hp">
        <div className="party-hp-text">
          <strong>{summary.hpCurrent}</strong>/{summary.hpMax} PG
          {summary.hpTemp > 0 && <span className="muted"> +{summary.hpTemp} temp.</span>}
          {state === "down" && <DeathTag combat={character.combat} />}
        </div>
        <div className="party-bar" aria-hidden="true">
          <span style={{ width: `${hpPercent(summary.hpCurrent, summary.hpMax)}%` }} />
        </div>
      </div>
      <dl className="party-stats">
        <div>
          <dt>CA</dt>
          <dd>{summary.armorClass}</dd>
        </div>
        <div>
          <dt>Perc.</dt>
          <dd>{summary.passivePerception}</dd>
        </div>
        <div>
          <dt>Insp.</dt>
          <dd>{summary.inspiration}</dd>
        </div>
      </dl>
      {conditions.length > 0 && <p className="party-conditions">{conditions.join(" · ")}</p>}
      <SendDamage tableId={tableId} member={member} name={summary.name} />
    </li>
  );
}

// El DM le manda daño a un jugador (trampa, hechizo, caída…): su app lo resta de la hoja.
function SendDamage({ tableId, member, name }: { tableId: string; member: TableMember; name: string }) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [source, setSource] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const value = Number.parseInt(amount, 10);

  async function handleSend() {
    setBusy(true);
    setMessage("");
    try {
      await sendDamage({
        tableId,
        targetUser: member.user_id,
        characterId: member.character_id,
        source: source.trim() || "El DM",
        label: "",
        amount: value,
        damageType: null,
      });
      setMessage(`Enviado: ${name} recibe ${value} de daño.`);
      setAmount("");
      setSource("");
      setOpen(false);
    } catch (sendError) {
      setMessage(sendError instanceof Error ? sendError.message : "No se pudo mandar el daño.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="party-damage">
      {open ? (
        <div className="party-damage-form">
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={999}
            placeholder="Daño"
            aria-label={`Daño para ${name}`}
            value={amount}
            autoFocus
            onChange={(e) => setAmount(e.target.value)}
          />
          <input
            placeholder="De qué (opcional)"
            aria-label="De dónde viene el daño"
            maxLength={60}
            value={source}
            onChange={(e) => setSource(e.target.value)}
          />
          <button
            type="button"
            className="button small button-danger"
            disabled={busy || !(value > 0)}
            onClick={() => void handleSend()}
          >
            Mandar
          </button>
          <button type="button" className="button small" onClick={() => setOpen(false)}>
            Cancelar
          </button>
        </div>
      ) : (
        <button type="button" className="button small" onClick={() => setOpen(true)}>
          Daño
        </button>
      )}
      {message && <p className="hint">{message}</p>}
    </div>
  );
}

// A 0 PG: cómo van sus salvaciones contra la muerte (las tira el jugador y llegan solas).
function DeathTag({ combat }: { combat: Character["combat"] }) {
  const state = deathState(combat);
  if (state === "dead") return <span className="item-tag tag-danger">Muerto</span>;
  if (state === "stable") return <span className="item-tag">Estable</span>;
  const { successes, failures } = combat.deathSaves;
  return (
    <span className="item-tag tag-warning" title="Salvaciones contra la muerte">
      Muriendo · {"✓".repeat(successes)}
      {"○".repeat(3 - successes)} {"✗".repeat(failures)}
      {"○".repeat(3 - failures)}
    </span>
  );
}
