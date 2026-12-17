import type { Character } from "../../../models/character";
import { hpPercent, hpState, summarizeCharacter, type TableMember } from "../../../models/gameTable";
import { characterSubtitle, conditionLabels } from "../../labels";

interface PartyPanelProps {
  members: TableMember[];
  characters: Map<string, Character>;
  online: Set<string>;
}

// Vista rápida del DM: PG, CA y estados de todo el grupo, actualizada en vivo.
export default function PartyPanel({ members, characters, online }: PartyPanelProps) {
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

function PartyRow({ member, character, isOnline }: { member: TableMember; character?: Character; isOnline: boolean }) {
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
          {state === "down" && <span className="item-tag tag-warning">Inconsciente</span>}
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
    </li>
  );
}
