import { useLiveQuery } from "dexie-react-hooks";
import { computeStats } from "../../../rules/characterStats";
import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { syncNow, useCloudState } from "../../../cloud/cloudSync";
import {
  deleteGameTable,
  getLinkedCharacters,
  getTableDetails,
  linkCharacter,
  regenerateInviteCode,
  removeMember,
  renameGameTable,
  setTableLevelMode,
  type TableDetails,
} from "../../../cloud/tablesApi";
import { applyCombatState, useCombatStates } from "../../../cloud/combatLive";
import { useTableChanges, useTablePresence } from "../../../cloud/tableLive";
import { listCharacters } from "../../../db/characterRepository";
import { totalLevel, type Character } from "../../../models/character";
import {
  editionAllowed,
  formatInviteCode,
  inviteLink,
  inviteMessage,
  tableEditionLabel,
  type TableMember,
  whatsappShareUrl,
} from "../../../models/gameTable";
import { useAppMode } from "../../appMode";
import EditableField from "../../components/EditableField";
import { characterSubtitle } from "../../labels";
import AwardsPanel from "./AwardsPanel";
import TablePacksPanel from "./TablePacksPanel";
import CallPanel from "./CallPanel";
import InitiativePanel from "./InitiativePanel";
import PartyPanel from "./PartyPanel";
import CloudGate from "./CloudGate";
import TableRollsPanel from "./TableRollsPanel";
import { TableMapPanel } from "../../maps/TableMapPanel";
import { ErrorBoundary } from "../../ErrorBoundary";
import { useWakeLock } from "../../useWakeLock";

const EncountersPanel = lazy(() => import("./EncountersPanel"));

export default function TablePage() {
  return (
    <CloudGate>
      <TableContent />
    </CloudGate>
  );
}

function TableContent() {
  const { id = "" } = useParams();
  const cloud = useCloudState();
  const userId = cloud.userId!;
  const [details, setDetails] = useState<TableDetails | null | undefined>(undefined);
  const [characters, setCharacters] = useState<Map<string, Character>>(new Map());
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0); // cambiarlo vuelve a cargar
  const dmMode = useAppMode() === "dm";
  const backTo = dmMode ? "/" : "/mesas";

  useEffect(() => {
    let cancelled = false;
    async function fetchTable() {
      const loaded = await getTableDetails(id);
      const linked = loaded && loaded.table.dm === userId ? await getLinkedCharacters(loaded.members) : new Map();
      return { loaded, linked };
    }
    fetchTable()
      .then(({ loaded, linked }) => {
        if (cancelled) return;
        setDetails(loaded);
        setCharacters(linked);
        setError("");
      })
      .catch((loadError: unknown) => {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : "No se pudo cargar la mesa.");
      });
    return () => {
      cancelled = true;
    };
  }, [id, userId, reloadKey]);

  const load = useCallback(() => setReloadKey((key) => key + 1), []);
  // En vivo: se recarga solo cuando cambian los jugadores, la mesa o (para el DM) sus personajes.
  useTableChanges(id, details?.table.dm === userId, load);
  // Atajo para el combate: los PG, estados y concentración de los jugadores llegan al instante.
  const onCombatState = useCallback(
    (state: Parameters<typeof applyCombatState>[1]) =>
      setCharacters((current) => {
        const entry = [...current].find(([, sheet]) => sheet.id === state.characterId);
        if (!entry) return current;
        return new Map(current).set(entry[0], applyCombatState(entry[1], state));
      }),
    [],
  );
  useCombatStates(id, details?.table.dm === userId, onCombatState);

  if (details === undefined && !error) return <p className="muted">Cargando la mesa…</p>;
  if (details === null) {
    return (
      <section className="panel placeholder">
        <h1>Mesa no encontrada</h1>
        <p>No existe o ya no formas parte de ella.</p>
        <Link to={backTo} className="button">
          Volver a mis mesas
        </Link>
      </section>
    );
  }

  return (
    <section>
      <p>
        <Link to={backTo}>← Mis mesas</Link>
      </p>
      {error && <p className="field-error">{error}</p>}
      {details &&
        (details.table.dm === userId ? (
          <DmView details={details} characters={characters} reload={load} dmMode={dmMode} userId={userId} />
        ) : (
          <PlayerView details={details} userId={userId} reload={load} />
        ))}
    </section>
  );
}

// Ejecuta una acción y, si falla, muestra el error en vez de quedarse callado.
function makeSafeAction(setMessage: (message: string) => void) {
  return (action: () => Promise<void>) => () => {
    action().catch((error: unknown) => setMessage(error instanceof Error ? error.message : "Algo salió mal."));
  };
}

// ---------- Vista del DM ----------

interface DmViewProps {
  details: TableDetails;
  characters: Map<string, Character>;
  reload: () => void;
  dmMode: boolean;
  userId: string;
}

function DmView({ details, characters, reload, dmMode, userId }: DmViewProps) {
  const navigate = useNavigate();
  const { table, members } = details;
  const online = useTablePresence(table.id, userId, table.dm_name);
  useWakeLock(true); // que la pantalla del DM no se apague a media partida
  const [message, setMessage] = useState("");
  const code = formatInviteCode(table.invite_code);
  const safe = makeSafeAction(setMessage);
  // Tres pestañas: "Combate" (todo para pelear), "Mapa" (mapas y fichas) y "Mesa" (invitar, jugadores, recompensas, ajustes).
  const [params, setParams] = useSearchParams();
  const requested = params.get("vista");
  const view =
    requested === "combate" || requested === "mapa" || requested === "mesa"
      ? requested
      : members.length > 0
        ? "combate"
        : "mesa";
  const setView = (next: "combate" | "mapa" | "mesa") => setParams({ vista: next }, { replace: true });

  const link = inviteLink(table.invite_code);
  const inviteText = inviteMessage(table.name, table.invite_code, link);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(inviteText);
      setMessage("Invitación copiada: pégala en el chat de tus jugadores.");
    } catch {
      setMessage(`Tu enlace es ${link}`);
    }
  }

  async function shareLink() {
    if (navigator.share) {
      await navigator.share({ title: "Grimorio", text: inviteText }).catch(() => undefined);
    } else {
      await copyLink();
    }
  }

  async function handleRegenerate() {
    if (
      !window.confirm(
        "¿Cambiar el código? El código y el enlace anteriores dejarán de funcionar (los jugadores que ya entraron se quedan).",
      )
    )
      return;
    await regenerateInviteCode(table.id);
    reload();
  }

  async function handleRemove(member: TableMember) {
    if (!window.confirm(`¿Sacar a ${member.display_name} de la mesa?`)) return;
    await removeMember(table.id, member.user_id);
    reload();
  }

  async function handleDelete() {
    if (!window.confirm(`¿Borrar la mesa "${table.name}"? Los jugadores conservan sus personajes.`)) return;
    await deleteGameTable(table.id);
    navigate("/mesas");
  }

  return (
    <>
      <div className="page-title">
        <h1>{table.name}</h1>
        <span className={`edition-badge edition-${table.edition}`}>Reglas {tableEditionLabel(table.edition)}</span>
      </div>
      <p className="muted">
        Eres el DM de esta mesa.
        {!dmMode && " Consejo: cambia a DM en la barra de arriba y tus mesas serán tu inicio."}
      </p>

      <div className="mode-switch table-views" role="tablist" aria-label="Secciones de la mesa">
        <button
          type="button"
          role="tab"
          aria-selected={view === "combate"}
          className={view === "combate" ? "active" : ""}
          onClick={() => setView("combate")}
        >
          Combate
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={view === "mapa"}
          className={view === "mapa" ? "active" : ""}
          onClick={() => setView("mapa")}
        >
          Mapa
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={view === "mesa"}
          className={view === "mesa" ? "active" : ""}
          onClick={() => setView("mesa")}
        >
          Mesa
        </button>
      </div>

      {view === "mapa" ? (
        <ErrorBoundary what="el mapa">
          <TableMapPanel
            table={table}
            isDm
            userId={userId}
            myTokenLabel={table.dm_name}
            mySpeed={null}
            reloadTable={reload}
          />
        </ErrorBoundary>
      ) : view === "combate" ? (
        <>
          <PartyPanel tableId={table.id} members={members} characters={characters} online={online} />

          <details className="panel encounters-panel">
            <summary>
              <h2>Encuentros preparados</h2>
            </summary>
            <Suspense fallback={<p className="muted">Cargando el bestiario…</p>}>
              <EncountersPanel
                tableId={table.id}
                edition={table.edition === "2024" ? "2024" : "2014"}
                partyLevels={members
                  .map((member) => characters.get(member.user_id))
                  .filter((sheet): sheet is Character => Boolean(sheet && sheet.deletedAt === null))
                  .map((sheet) => totalLevel(sheet))}
              />
            </Suspense>
          </details>

          <InitiativePanel
            table={table}
            isDm
            userId={userId}
            character={null}
            reloadTable={reload}
            members={members}
            characters={characters}
          />

          <TableRollsPanel tableId={table.id} tableName={table.name} isDm character={null} showList={false} />
        </>
      ) : (
        <>
          <CallPanel table={table} isDm reload={reload} />

          <div className="panel invite-panel">
            <h2>Invitar jugadores</h2>
            <p className="invite-code">{code}</p>
            <div className="backup-actions">
              <a
                className="button button-primary"
                href={whatsappShareUrl(inviteText)}
                target="_blank"
                rel="noopener noreferrer"
              >
                Invitar por WhatsApp
              </a>
              <button type="button" className="button" onClick={safe(shareLink)}>
                Compartir
              </button>
              <button type="button" className="button" onClick={safe(copyLink)}>
                Copiar invitación
              </button>
              <button type="button" className="button" onClick={safe(handleRegenerate)}>
                Cambiar código
              </button>
            </div>
            {message && <p className="hint">{message}</p>}
            <p className="hint">
              Al tocar el enlace, tus jugadores entran directo a la mesa. También pueden escribir el código en Mesas →
              "Unirme a una mesa".
            </p>
          </div>

          <div className="panel">
            <div className="section-header">
              <h2>Jugadores ({members.length})</h2>
              <button type="button" className="button small" onClick={reload}>
                Actualizar
              </button>
            </div>
            {members.length === 0 ? (
              <p className="muted">Todavía no se une nadie. Comparte el código.</p>
            ) : (
              <ul className="member-list">
                {members.map((member) => (
                  <li key={member.user_id} className="member-item">
                    <div className="member-header">
                      <span className="member-name">
                        <span className={online.has(member.user_id) ? "presence-dot online" : "presence-dot"} />
                        <strong>{member.display_name}</strong>
                      </span>
                      <button
                        type="button"
                        className="button small button-danger"
                        onClick={safe(() => handleRemove(member))}
                      >
                        Sacar
                      </button>
                    </div>
                    <p className="muted">{memberCharacterLine(member, characters.get(member.user_id))}</p>
                  </li>
                ))}
              </ul>
            )}
            <p className="hint">
              Ves la hoja que cada jugador enlazó (arriba, en "El grupo"), pero no puedes cambiarla. La XP, las monedas
              y los objetos se dan abajo.
            </p>
          </div>

          <AwardsPanel
            tableId={table.id}
            members={members}
            characters={characters}
            levelMode={table.level_mode}
            onChange={reload}
          />

          <TablePacksPanel tableId={table.id} isDm />

          <div className="panel form">
            <h2>Ajustes de la mesa</h2>
            <EditableField
              label="Nombre de la mesa"
              value={table.name}
              onSave={async (value) => {
                await renameGameTable(table.id, value);
                reload();
              }}
            />
            <label className="field">
              <span>Forma de subir de nivel</span>
              <select
                value={table.level_mode}
                onChange={(event) => {
                  const mode = event.target.value === "milestone" ? "milestone" : "xp";
                  safe(async () => {
                    await setTableLevelMode(table.id, mode);
                    reload();
                  })();
                }}
              >
                <option value="xp">Por experiencia (das XP y suben al alcanzarla)</option>
                <option value="milestone">Por hitos (tú decides cuándo suben)</option>
              </select>
            </label>
            <p className="hint">
              Con hitos, en "Dar recompensas" aparece "Subir de nivel (hito)". Si da error, falta correr
              supabase/dm-mejoras.sql en Supabase.
            </p>
            <div>
              <button type="button" className="button button-danger" onClick={safe(handleDelete)}>
                Borrar mesa
              </button>
            </div>
          </div>
        </>
      )}
    </>
  );
}

function memberCharacterLine(member: TableMember, character: Character | undefined): string {
  if (!member.character_id) return "Todavía no enlaza un personaje.";
  if (!character) return "Enlazó un personaje que todavía no se sube a la nube. Pídele que abra la app.";
  const deleted = character.deletedAt !== null ? " (en papelera)" : "";
  return `${character.name} · ${characterSubtitle(character)} · Reglas ${character.edition}${deleted}`;
}

// ---------- Vista del jugador ----------

interface PlayerViewProps {
  details: TableDetails;
  userId: string;
  reload: () => void;
}

function PlayerView({ details, userId, reload }: PlayerViewProps) {
  const navigate = useNavigate();
  const { table, members } = details;
  const me = members.find((member) => member.user_id === userId);
  const online = useTablePresence(table.id, userId, me?.display_name ?? "Jugador");
  const myCharacters = useLiveQuery(listCharacters, []);
  const [message, setMessage] = useState("");

  const safe = makeSafeAction(setMessage);
  const linkedCharacter = (myCharacters ?? []).find((character) => character.id === me?.character_id);
  // Su velocidad (con bonos de rasgos y objetos) limita cuánto avanza su ficha en el mapa durante el combate.
  const myLinkedSpeed = linkedCharacter ? computeStats(linkedCharacter).speed : null;
  const options = (myCharacters ?? []).filter((character) => editionAllowed(table.edition, character.edition));

  async function handleLink(characterId: string) {
    await linkCharacter(table.id, userId, characterId === "" ? null : characterId);
    await syncNow(); // que el DM vea la versión más reciente
    setMessage(characterId === "" ? "Personaje desenlazado." : "Listo: tu DM ya puede ver tu hoja.");
    reload();
  }

  async function handleLeave() {
    if (!window.confirm(`¿Salir de "${table.name}"? Tu personaje se queda contigo.`)) return;
    await removeMember(table.id, userId);
    await syncNow(); // quita el bloqueo de XP de tu personaje
    navigate("/mesas");
  }

  return (
    <>
      <div className="page-title">
        <h1>{table.name}</h1>
        <span className={`edition-badge edition-${table.edition}`}>Reglas {tableEditionLabel(table.edition)}</span>
      </div>
      <p className="muted">DM: {table.dm_name}</p>

      <CallPanel table={table} isDm={false} reload={reload} />

      <InitiativePanel
        table={table}
        isDm={false}
        userId={userId}
        character={(myCharacters ?? []).find((character) => character.id === me?.character_id) ?? null}
        reloadTable={reload}
      />

      <ErrorBoundary what="el mapa">
        <TableMapPanel
          table={table}
          isDm={false}
          userId={userId}
          myTokenLabel={
            (myCharacters ?? []).find((character) => character.id === me?.character_id)?.name ??
            me?.display_name ??
            "Jugador"
          }
          mySpeed={myLinkedSpeed}
          reloadTable={reload}
        />
      </ErrorBoundary>

      <div className="panel form">
        <h2>Tu personaje en esta mesa</h2>
        <label className="field">
          <span>Personaje</span>
          <select value={me?.character_id ?? ""} onChange={(e) => safe(() => handleLink(e.target.value))()}>
            <option value="">Sin elegir</option>
            {options.map((character) => (
              <option key={character.id} value={character.id}>
                {character.name} · {characterSubtitle(character)} · {character.edition}
              </option>
            ))}
          </select>
        </label>
        {options.length === 0 && (
          <p className="hint">
            No tienes personajes de reglas {tableEditionLabel(table.edition)}.{" "}
            <Link to="/personaje/nuevo">Crea uno</Link>.
          </p>
        )}
        <p className="hint">Tu DM podrá ver la hoja del personaje que elijas (no puede cambiarla).</p>
        {message && <p className="level-up-banner">{message}</p>}
      </div>

      <TableRollsPanel
        tableId={table.id}
        tableName={table.name}
        isDm={false}
        character={(myCharacters ?? []).find((character) => character.id === me?.character_id) ?? null}
      />

      <TablePacksPanel tableId={table.id} isDm={false} />

      <div className="panel">
        <div className="section-header">
          <h2>Jugadores ({members.length})</h2>
          <span className="muted">{online.has(table.dm) ? "Tu DM está conectado" : "Tu DM no está conectado"}</span>
        </div>
        <ul className="bonus-list">
          {members.map((member) => (
            <li key={member.user_id}>
              <span className="member-name">
                <span className={online.has(member.user_id) ? "presence-dot online" : "presence-dot"} />
                <strong>{member.display_name}</strong>
              </span>
              <span className="muted">
                {member.user_id === userId ? "tú" : ""}
                {member.character_id ? " · con personaje" : " · sin personaje todavía"}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <button type="button" className="button button-danger" onClick={safe(handleLeave)}>
          Salir de la mesa
        </button>
      </div>
    </>
  );
}
