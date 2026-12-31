import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  addToken,
  clearTokens,
  deleteMap,
  deleteToken,
  moveToken,
  setActiveMap,
  updateMap,
  updateToken,
  uploadMap,
  useMapImage,
  useTableMapsLive,
  type MapSettings,
} from "../../cloud/mapsApi";
import {
  CREATURE_SIZES,
  freeSpotNear,
  GRID_SIZE_MAX,
  GRID_SIZE_MIN,
  MAP_NAME_MAX,
  nextTokenLabel,
  NPC_COLOR,
  ENEMY_COLOR,
  type BattleMap,
  type MapToken,
  type TokenKind,
} from "../../models/battleMap";
import type { GameTable } from "../../models/gameTable";
import { limitsFor } from "../../models/plan";
import { MapBoard } from "./MapBoard";

// Pestaña "Mapa" de la mesa. El DM sube mapas, ajusta la cuadrícula, elige cuál ven los
// jugadores y pone enemigos. Cada jugador pone y mueve su propia ficha.
// Las posiciones quedan guardadas en la nube: una batalla a medias sigue igual la próxima sesión.

interface TableMapPanelProps {
  table: GameTable;
  isDm: boolean;
  userId: string;
  myTokenLabel: string; // nombre para la ficha del jugador (su personaje o su nombre en la mesa)
  reloadTable: () => void;
}

export function TableMapPanel({ table, isDm, userId, myTokenLabel, reloadTable }: TableMapPanelProps) {
  const { maps, tokens, error, reload, setTokensLocal, setMapsLocal } = useTableMapsLive(table.id);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [placing, setPlacing] = useState(false);

  // El jugador ve el mapa que muestra el DM; el DM puede revisar cualquiera (por defecto, el visible).
  const visibleId = table.active_map;
  const currentId = isDm ? (chosenId ?? visibleId ?? maps?.[0]?.id ?? null) : visibleId;
  const map = maps?.find((candidate) => candidate.id === currentId) ?? null;
  // (El servidor ya no les manda las fichas escondidas a los jugadores; esto es por si acaso.)
  const mapTokens = map ? tokens.filter((token) => token.map_id === map.id && (isDm || !token.hidden)) : [];
  const myToken = mapTokens.find((token) => token.user_id === userId) ?? null;
  const selected = mapTokens.find((token) => token.id === selectedId) ?? null;
  const image = useMapImage(map?.image_path ?? null);

  function run(action: () => Promise<void>, done?: string) {
    setMessage("");
    action()
      .then(() => {
        if (done) setMessage(done);
      })
      .catch((actionError: unknown) => {
        setMessage(actionError instanceof Error ? actionError.message : "Algo salió mal.");
        reload();
      });
  }

  function canMove(token: MapToken) {
    return isDm || token.user_id === userId;
  }

  function handleMove(token: MapToken, x: number, y: number) {
    // Se ve en su lugar al instante; la nube lo confirma y avisa a los demás.
    setTokensLocal((current) => current.map((item) => (item.id === token.id ? { ...item, x, y } : item)));
    run(() => moveToken(token.id, x, y));
  }

  function handlePlace(cell: { x: number; y: number }) {
    if (!map) return;
    setPlacing(false);
    run(
      () =>
        addToken({
          mapId: map.id,
          tableId: table.id,
          kind: "player",
          userId,
          label: myTokenLabel,
          x: cell.x,
          y: cell.y,
        }),
      "Listo: arrastra tu ficha para moverla.",
    );
  }

  if (error) {
    return (
      <div className="panel">
        <h2>Mapa</h2>
        <p className="level-up-banner">{error}</p>
      </div>
    );
  }
  if (!maps) return <p className="muted">Cargando los mapas…</p>;

  // ---------- Jugador ----------
  if (!isDm) {
    if (!map) {
      return (
        <div className="panel">
          <h2>Mapa</h2>
          <p className="muted">Tu DM todavía no muestra un mapa. Cuando lo haga, aparecerá aquí.</p>
        </div>
      );
    }
    return (
      <div className="panel map-panel">
        <div className="section-header">
          <h2>{map.name}</h2>
        </div>
        <MapBoard
          map={map}
          imageUrl={image.url}
          tokens={mapTokens}
          canMove={canMove}
          onMove={handleMove}
          placing={placing ? { size: 1 } : null}
          onPlace={handlePlace}
        />
        {image.error && <p className="level-up-banner">{image.error}</p>}
        {placing ? (
          <div className="map-actions">
            <p className="hint">Toca el cuadro donde quieres poner tu ficha.</p>
            <button type="button" className="button small" onClick={() => setPlacing(false)}>
              Cancelar
            </button>
          </div>
        ) : myToken ? (
          <div className="map-actions">
            <p className="hint">Arrastra tu ficha para moverla. Todos la ven moverse al instante.</p>
            <button type="button" className="button small" onClick={() => run(() => deleteToken(myToken.id))}>
              Quitar mi ficha
            </button>
          </div>
        ) : (
          <div className="map-actions">
            <button type="button" className="button button-primary" onClick={() => setPlacing(true)}>
              Poner mi ficha
            </button>
            <p className="hint">Saldrá con el nombre {myTokenLabel}.</p>
          </div>
        )}
        {message && <p className="level-up-banner">{message}</p>}
      </div>
    );
  }

  // ---------- DM ----------
  const limits = limitsFor();
  return (
    <div className="panel map-panel">
      <div className="section-header">
        <h2>Mapas</h2>
        <span className="muted">
          {maps.length} de {limits.mapsPerTable}
        </span>
      </div>

      {maps.length > 0 && (
        <div className="chip-list map-list" role="group" aria-label="Mapas de la mesa">
          {maps.map((candidate) => (
            <button
              key={candidate.id}
              type="button"
              className={candidate.id === currentId ? "chip active" : "chip"}
              aria-pressed={candidate.id === currentId}
              onClick={() => {
                setChosenId(candidate.id);
                setSelectedId(null);
              }}
            >
              {candidate.id === visibleId ? "👁 " : ""}
              {candidate.name}
            </button>
          ))}
        </div>
      )}

      {map ? (
        <>
          <div className="map-visibility">
            {visibleId === map.id ? (
              <>
                <span className="map-visible-badge">Tus jugadores ven este mapa</span>
                <button
                  type="button"
                  className="button small"
                  onClick={() => run(() => setActiveMap(table.id, null).then(reloadTable), "Mapa oculto.")}
                >
                  Ocultar
                </button>
              </>
            ) : (
              <button
                type="button"
                className="button button-primary"
                onClick={() =>
                  run(() => setActiveMap(table.id, map.id).then(reloadTable), "Tus jugadores ya ven este mapa.")
                }
              >
                Mostrar a los jugadores
              </button>
            )}
          </div>

          {/* En computadora: el mapa a la izquierda y los controles a la derecha, para ver los cambios al ajustar. */}
          <div className="map-workspace">
            <div className="map-stage">
              <MapBoard
                map={map}
                imageUrl={image.url}
                tokens={mapTokens}
                canMove={canMove}
                onMove={handleMove}
                selectedId={selectedId}
                onSelect={(token) => setSelectedId(token?.id ?? null)}
              />
              {image.error && <p className="level-up-banner">{image.error}</p>}
              {message && <p className="level-up-banner">{message}</p>}

              {selected ? (
                <SelectedToken token={selected} onDone={() => setSelectedId(null)} run={run} />
              ) : (
                <p className="hint">
                  Toca una ficha para esconderla, cambiar su tamaño o quitarla. Cada jugador pone su propia ficha desde
                  su teléfono.
                </p>
              )}
            </div>
            <aside className="map-side" aria-label="Controles del mapa">
              <GridSettings
                key={map.id}
                map={map}
                run={run}
                onPreview={(settings) =>
                  setMapsLocal((current) =>
                    current ? current.map((item) => (item.id === map.id ? { ...item, ...settings } : item)) : current,
                  )
                }
                onSaved={reload}
              />
              <AddEnemyForm map={map} tokens={mapTokens} tableId={table.id} run={run} />

              <div className="map-actions">
                <button
                  type="button"
                  className="button small"
                  onClick={() => {
                    if (
                      window.confirm("¿Quitar los enemigos y PNJ de este mapa? Las fichas de los jugadores se quedan.")
                    )
                      run(() => clearTokens(map.id, "enemies"), "Enemigos quitados.");
                  }}
                >
                  Limpiar enemigos
                </button>
                <button
                  type="button"
                  className="button small"
                  onClick={() => {
                    if (window.confirm("¿Quitar todas las fichas de este mapa, también las de los jugadores?"))
                      run(() => clearTokens(map.id, "all"), "Fichas quitadas.");
                  }}
                >
                  Quitar todas las fichas
                </button>
              </div>

              <details className="map-more">
                <summary>Renombrar o borrar este mapa</summary>
                <RenameMap key={map.id} map={map} run={run} />
                <button
                  type="button"
                  className="button button-danger"
                  onClick={() => {
                    if (!window.confirm(`¿Borrar el mapa "${map.name}" con todas sus fichas? No se puede deshacer.`))
                      return;
                    setChosenId(null);
                    run(() => deleteMap(map).then(reloadTable), "Mapa borrado.");
                  }}
                >
                  Borrar mapa
                </button>
              </details>
            </aside>
          </div>
        </>
      ) : (
        <p className="muted">
          Sube la imagen de un mapa (una foto, un PNG de internet o uno hecho en otra app). Tus jugadores lo verán con
          cuadrícula y podrán poner sus fichas.
        </p>
      )}

      <UploadMapForm
        tableId={table.id}
        mapCount={maps.length}
        onUploaded={(created) => {
          setChosenId(created.id);
          reload();
        }}
      />
    </div>
  );
}

type Run = (action: () => Promise<void>, done?: string) => void;

function SelectedToken({ token, onDone, run }: { token: MapToken; onDone: () => void; run: Run }) {
  return (
    <div className="map-selected">
      <strong>{token.label}</strong>
      {token.kind !== "player" && (
        <button
          type="button"
          className="button small"
          onClick={() => run(() => updateToken(token.id, { hidden: !token.hidden }))}
        >
          {token.hidden ? "Mostrar a los jugadores" : "Esconder"}
        </button>
      )}
      <label className="field map-inline-field">
        <span>Tamaño</span>
        <select
          value={token.size}
          onChange={(event) => run(() => updateToken(token.id, { size: Number(event.target.value) }))}
        >
          {CREATURE_SIZES.map((option) => (
            <option key={option.size} value={option.size}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        className="button small button-danger"
        onClick={() => {
          onDone();
          run(() => deleteToken(token.id));
        }}
      >
        Quitar
      </button>
    </div>
  );
}

function AddEnemyForm({
  map,
  tokens,
  tableId,
  run,
}: {
  map: BattleMap;
  tokens: MapToken[];
  tableId: string;
  run: Run;
}) {
  const [name, setName] = useState("");
  const [size, setSize] = useState(1);
  const [kind, setKind] = useState<TokenKind>("enemy");
  const [hidden, setHidden] = useState(false);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const label = nextTokenLabel(name || (kind === "npc" ? "PNJ" : "Enemigo"), tokens);
    // Aparece cerca del centro del mapa; el DM la arrastra a su lugar.
    const center = {
      x: (map.width / 2 - map.grid_offset_x) / map.grid_size - size / 2,
      y: (map.height / 2 - map.grid_offset_y) / map.grid_size - size / 2,
    };
    const spot = freeSpotNear(center, tokens);
    run(() =>
      addToken({
        mapId: map.id,
        tableId,
        kind,
        label,
        x: spot.x,
        y: spot.y,
        size,
        hidden,
        color: kind === "npc" ? NPC_COLOR : ENEMY_COLOR,
      }),
    );
  }

  return (
    <form className="map-add-enemy" onSubmit={handleSubmit}>
      <h3>Agregar ficha</h3>
      <div className="map-add-row">
        <label className="field">
          <span>Nombre</span>
          <input value={name} maxLength={37} placeholder="Goblin" onChange={(event) => setName(event.target.value)} />
        </label>
        <label className="field">
          <span>Tipo</span>
          <select value={kind} onChange={(event) => setKind(event.target.value as TokenKind)}>
            <option value="enemy">Enemigo</option>
            <option value="npc">PNJ</option>
          </select>
        </label>
        <label className="field">
          <span>Tamaño</span>
          <select value={size} onChange={(event) => setSize(Number(event.target.value))}>
            {CREATURE_SIZES.map((option) => (
              <option key={option.size} value={option.size}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="checkbox">
        <input type="checkbox" checked={hidden} onChange={(event) => setHidden(event.target.checked)} />
        Escondida (solo tú la ves, para emboscadas)
      </label>
      <button type="submit" className="button">
        Agregar al mapa
      </button>
      <p className="hint">Si repites el nombre se numeran solas: Goblin, Goblin 2, Goblin 3…</p>
    </form>
  );
}

function GridSettings({
  map,
  run,
  onPreview,
  onSaved,
}: {
  map: BattleMap;
  run: Run;
  onPreview: (settings: MapSettings) => void;
  onSaved: () => void;
}) {
  const [draft, setDraft] = useState<MapSettings>({});
  const timer = useRef<number | undefined>(undefined);
  const value = { ...map, ...draft };
  const maxCell = Math.min(GRID_SIZE_MAX, Math.max(GRID_SIZE_MIN + 1, Math.round(Math.min(map.width, map.height) / 2)));

  // Se guarda medio segundo después de dejar de mover el control.
  function change(settings: MapSettings) {
    setDraft((current) => ({ ...current, ...settings }));
    onPreview(settings); // el mapa cambia al instante en tu pantalla
    window.clearTimeout(timer.current);
    const next = { ...draft, ...settings };
    timer.current = window.setTimeout(() => run(() => updateMap(map.id, next).then(onSaved)), 500);
  }

  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <details className="map-more map-grid-settings" open>
      <summary>Ajustar la cuadrícula</summary>
      <p className="hint">Haz que los cuadros coincidan con los del dibujo. Mientras ajustas, todos lo ven cambiar.</p>
      <label className="field">
        <span>Tamaño del cuadro: {Math.round(value.grid_size)} px</span>
        <input
          type="range"
          min={GRID_SIZE_MIN}
          max={maxCell}
          step={0.5}
          value={value.grid_size}
          onChange={(event) => change({ grid_size: Number(event.target.value) })}
        />
      </label>
      <label className="field">
        <span>Mover a los lados: {Math.round(value.grid_offset_x)} px</span>
        <input
          type="range"
          min={0}
          max={Math.round(value.grid_size)}
          step={0.5}
          value={Math.min(value.grid_offset_x, value.grid_size)}
          onChange={(event) => change({ grid_offset_x: Number(event.target.value) })}
        />
      </label>
      <label className="field">
        <span>Mover arriba o abajo: {Math.round(value.grid_offset_y)} px</span>
        <input
          type="range"
          min={0}
          max={Math.round(value.grid_size)}
          step={0.5}
          value={Math.min(value.grid_offset_y, value.grid_size)}
          onChange={(event) => change({ grid_offset_y: Number(event.target.value) })}
        />
      </label>
      <label className="checkbox">
        <input
          type="checkbox"
          checked={value.show_grid}
          onChange={(event) => change({ show_grid: event.target.checked })}
        />
        Mostrar la cuadrícula
      </label>
    </details>
  );
}

function RenameMap({ map, run }: { map: BattleMap; run: Run }) {
  const [name, setName] = useState(map.name);
  return (
    <form
      className="map-add-row"
      onSubmit={(event) => {
        event.preventDefault();
        if (name.trim()) run(() => updateMap(map.id, { name: name.trim() }), "Nombre guardado.");
      }}
    >
      <label className="field">
        <span>Nombre del mapa</span>
        <input value={name} maxLength={MAP_NAME_MAX} onChange={(event) => setName(event.target.value)} />
      </label>
      <button type="submit" className="button small">
        Guardar
      </button>
    </form>
  );
}

function UploadMapForm({
  tableId,
  mapCount,
  onUploaded,
}: {
  tableId: string;
  mapCount: number;
  onUploaded: (map: BattleMap) => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const limits = limitsFor();
  const full = mapCount >= limits.mapsPerTable;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!file) {
      setMessage("Elige primero la imagen del mapa.");
      return;
    }
    setBusy(true);
    setMessage("Preparando y subiendo la imagen…");
    try {
      const created = await uploadMap(tableId, file, name, mapCount);
      setFile(null);
      setName("");
      if (inputRef.current) inputRef.current.value = "";
      setMessage("Mapa subido. Ajusta la cuadrícula y muéstraselo a tus jugadores.");
      onUploaded(created);
    } catch (uploadError) {
      setMessage(uploadError instanceof Error ? uploadError.message : "No se pudo subir el mapa.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="map-upload" onSubmit={handleSubmit}>
      <h3>Subir un mapa</h3>
      {full ? (
        <p className="hint">
          Llegaste al máximo de {limits.mapsPerTable} mapas en esta mesa. Borra alguno para subir otro.
        </p>
      ) : (
        <>
          <label className="field">
            <span>Imagen (JPG, PNG o WebP)</span>
            <input
              ref={inputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(event) => {
                setFile(event.target.files?.[0] ?? null);
                setMessage("");
              }}
            />
          </label>
          <label className="field">
            <span>Nombre (opcional)</span>
            <input
              value={name}
              maxLength={MAP_NAME_MAX}
              placeholder="Cueva del dragón"
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <button type="submit" className="button" disabled={busy}>
            {busy ? "Subiendo…" : "Subir mapa"}
          </button>
          <p className="hint">
            La imagen se achica a {limits.mapImageMaxSide} px y se comprime antes de subirla, para cuidar el espacio.
          </p>
        </>
      )}
      {message && <p className="level-up-banner">{message}</p>}
    </form>
  );
}
