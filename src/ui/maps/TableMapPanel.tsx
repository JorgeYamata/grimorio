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
import { listEnemyHp, useInitiative } from "../../cloud/initiativeApi";
import type { EnemyHp, InitiativeEntry } from "../../models/initiative";
import { conditionNames } from "../../rules/core/conditionNames";
import type { ConditionId } from "../../rules/core/conditions";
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
  FEET_PER_CELL,
  movementCells,
  turnMoveKey,
  cellsAfterStanding,
  turnStoodKey,
  allCells,
  CELL_LIST_MAX,
  isInFog,
  moveCost,
  paintCells,
  readUsedCells,
  sizeCells,
  type Point,
  crossesWall,
  distanceToWall,
  DRAWING_COLORS,
  DRAWINGS_MAX,
  simplifyStroke,
  tokenCenter,
  WALLS_MAX,
  type Drawing,
  type Wall,
} from "../../models/battleMap";
import type { GameTable } from "../../models/gameTable";
import { limitsFor } from "../../models/plan";
import { MapBoard, type MapTool, type PaintTool, type TokenExtras } from "./MapBoard";
import {
  cellPixels,
  difficultOf,
  GENERATED_KINDS,
  GENERATED_SIZES,
  generateMap,
  randomSeed,
  wallsOf,
  type GeneratedKind,
} from "../../models/mapGenerator";
import { canvasToFile, renderGeneratedMap } from "./renderGeneratedMap";

// Pestaña "Mapa" de la mesa. El DM sube mapas, ajusta la cuadrícula, elige cuál ven los
// jugadores y pone enemigos. Cada jugador pone y mueve su propia ficha.
// Las posiciones quedan guardadas en la nube: una batalla a medias sigue igual la próxima sesión.

interface TableMapPanelProps {
  table: GameTable;
  isDm: boolean;
  userId: string;
  myTokenLabel: string; // nombre para la ficha del jugador (su personaje o su nombre en la mesa)
  mySpeed: number | null; // velocidad en pies del personaje ligado (null = sin personaje)
  reloadTable: () => void;
}

export function TableMapPanel({ table, isDm, userId, myTokenLabel, mySpeed, reloadTable }: TableMapPanelProps) {
  const { maps, tokens, error, reload, setTokensLocal, setMapsLocal } = useTableMapsLive(table.id, table.active_map);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [placing, setPlacing] = useState(false);

  const [tool, setTool] = useState<MapTool>("move");
  const { entries } = useInitiative(table.id);
  const enemyHp = useMapEnemyHp(table.id, isDm, entries);

  // El jugador ve el mapa que muestra el DM; el DM puede revisar cualquiera (por defecto, el visible).
  const visibleId = table.active_map;
  const currentId = isDm ? (chosenId ?? visibleId ?? maps?.[0]?.id ?? null) : visibleId;
  const map = maps?.find((candidate) => candidate.id === currentId) ?? null;
  const revealed = new Set(map?.fog_revealed ?? []);
  const difficult = new Set(map?.difficult ?? []);
  const fogOn = Boolean(map?.fog_enabled);
  // (El servidor ya no les manda las fichas escondidas a los jugadores; esto es por si acaso.)
  // Con la niebla puesta, el jugador no ve las fichas que están en cuadros sin revelar (salvo la suya).
  const mapTokens = map
    ? tokens.filter(
        (token) =>
          token.map_id === map.id &&
          (isDm || (!token.hidden && (!fogOn || token.user_id === userId || !isInFog(token, token.size, revealed)))),
      )
    : [];
  const myToken = mapTokens.find((token) => token.user_id === userId) ?? null;
  const selected = mapTokens.find((token) => token.id === selectedId) ?? null;
  const image = useMapImage(map?.image_path ?? null);

  // ---------- Turnos: en combate, cada jugador mueve su ficha solo en su turno ----------
  const turnId = table.initiative_turn;
  const inCombat = turnId !== null;
  const turnEntry = entries.find((entry) => entry.id === turnId) ?? null;
  const myTurn = inCombat && turnEntry !== null && turnEntry.user_id === userId;
  // La ficha de quien tiene el turno: la ligada a su lugar en la iniciativa, o la del jugador.
  const turnToken =
    mapTokens.find((token) => turnId !== null && token.entry_id === turnId) ??
    (turnEntry?.user_id ? mapTokens.find((token) => token.user_id === turnEntry.user_id) : undefined) ??
    null;
  const moveKey = turnId ? turnMoveKey(table.id, table.initiative_round, turnId) : null;
  const [, setMovedTick] = useState(0);
  // El movimiento se puede repartir: se lleva la cuenta de lo avanzado en este turno.
  const usedCells = moveKey ? readUsedCells(readValue(moveKey)) : 0;
  const [dash, setDash] = useState<{ key: string | null; on: boolean }>({ key: null, on: false });
  const dashing = dash.key === moveKey && dash.on;
  const speedFeet = mySpeed ?? 30;
  // Si se levantó en este turno (estaba derribado), ya gastó la mitad de su velocidad.
  const stood = turnId !== null && readValue(turnStoodKey(table.id, table.initiative_round, turnId)) === "1";
  const walkCells = movementCells(speedFeet, dashing);
  const turnCells = stood ? cellsAfterStanding(walkCells, speedFeet) : walkCells;
  const remainingCells = Math.max(0, turnCells - usedCells);

  function moveLimit(token: MapToken): number | null {
    return !isDm && inCombat && token.user_id === userId ? remainingCells : null;
  }

  function moveCostFor(token: MapToken, target: Point): number {
    return moveCost(token, target, token.size, difficult);
  }

  // PG y estados de cada ficha ligada a la iniciativa (los PG de las criaturas solo los ve el DM).
  function tokenExtras(token: MapToken): TokenExtras | null {
    const entry = token.entry_id ? entries.find((item) => item.id === token.entry_id) : undefined;
    if (!entry) return null;
    const hp = isDm ? enemyHp.get(entry.id) : undefined;
    return {
      conditions: entry.conditions.map((id) => conditionNames[id as ConditionId] ?? id),
      hpPercent: hp && hp.max > 0 ? Math.round((hp.current / hp.max) * 100) : undefined,
      defeated: hp ? hp.current <= 0 : false,
    };
  }

  // El DM pinta niebla o terreno difícil arrastrando un rectángulo.
  function handlePaint(cells: string[], paint: PaintTool) {
    if (!map) return;
    const changes =
      paint === "reveal" || paint === "hide"
        ? { fog_revealed: paintCells(map.fog_revealed, cells, paint === "reveal") }
        : { difficult: paintCells(map.difficult, cells, paint === "difficult") };
    saveMapCells(changes);
  }

  // Lápiz del DM: cada trazo se guarda aparte (se puede deshacer el último).
  const [drawColor, setDrawColor] = useState(DRAWING_COLORS[0]);
  function handleDraw(points: Point[]) {
    if (!map) return;
    if (map.drawings.length >= DRAWINGS_MAX) {
      setMessage("Ya hay demasiados dibujos en este mapa: borra algunos.");
      return;
    }
    const drawing: Drawing = { id: crypto.randomUUID(), color: drawColor, width: 0.08, points: simplifyStroke(points) };
    saveMapCells({ drawings: [...map.drawings, drawing] });
  }

  function handleWall(wall: Wall) {
    if (!map) return;
    if (map.walls.length >= WALLS_MAX) {
      setMessage("Ya hay demasiadas paredes en este mapa.");
      return;
    }
    saveMapCells({ walls: [...map.walls, wall] });
  }

  // Tocar cerca de una pared (menos de medio cuadro) la quita.
  function handleUnwall(point: Point) {
    if (!map || map.walls.length === 0) return;
    let nearest = -1;
    let best = 0.5;
    map.walls.forEach((wall, index) => {
      const distance = distanceToWall(point, wall);
      if (distance < best) {
        best = distance;
        nearest = index;
      }
    });
    if (nearest >= 0) saveMapCells({ walls: map.walls.filter((_, index) => index !== nearest) });
  }

  function saveMapCells(changes: {
    fog_enabled?: boolean;
    fog_revealed?: string[];
    difficult?: string[];
    drawings?: Drawing[];
    walls?: Wall[];
  }) {
    if (!map) return;
    if ((changes.fog_revealed?.length ?? 0) > CELL_LIST_MAX || (changes.difficult?.length ?? 0) > CELL_LIST_MAX) {
      setMessage("El mapa es demasiado grande para pintar tantos cuadros. Haz los cuadros más grandes.");
      return;
    }
    setMapsLocal((current) =>
      current ? current.map((item) => (item.id === map.id ? { ...item, ...changes } : item)) : current,
    );
    run(() => updateMap(map.id, changes));
  }

  function run(action: () => Promise<void>, done?: string) {
    setMessage("");
    action()
      .then(() => {
        if (done) setMessage(done);
        reload(); // lo propio se ve al momento, sin esperar el aviso de la nube
      })
      .catch((actionError: unknown) => {
        setMessage(actionError instanceof Error ? actionError.message : "Algo salió mal.");
        reload();
      });
  }

  function canMove(token: MapToken) {
    if (isDm) return true;
    if (token.user_id !== userId) return false;
    return !inCombat || (myTurn && remainingCells > 0);
  }

  function handleMove(token: MapToken, x: number, y: number) {
    // Los jugadores no atraviesan las paredes que marcó el DM (el DM sí puede mover todo).
    if (!isDm && map && crossesWall(tokenCenter(token, token.size), tokenCenter({ x, y }, token.size), map.walls)) {
      setMessage("Hay una pared en el camino: rodéala. Tu ficha regresó a su lugar.");
      return;
    }
    if (!isDm && inCombat && moveKey) {
      // Se descuenta lo que costó (el terreno difícil cuesta el doble); lo que sobra se usa después.
      writeValue(moveKey, String(usedCells + moveCostFor(token, { x, y })));
      setMovedTick((tick) => tick + 1);
    }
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
          moveLimit={moveLimit}
          moveCostFor={moveCostFor}
          onMoveTooFar={(_token, limit) =>
            setMessage(
              `Te quedan ${limit} ${limit === 1 ? "cuadro" : "cuadros"} (${limit * FEET_PER_CELL} pies); el terreno difícil cuesta el doble. Tu ficha regresó a su lugar.`,
            )
          }
          tool={tool}
          drawings={map.drawings}
          fog={fogOn ? { revealed, opaque: true } : null}
          difficult={difficult}
          turnTokenId={turnToken?.id ?? null}
          tokenExtras={tokenExtras}
        />
        <MapTools tool={tool} onChange={setTool} isDm={false} fogOn={fogOn} />
        {inCombat && myToken && (
          <div className="map-turn">
            {!myTurn ? (
              <p className="hint map-turn-text">Estamos en combate: podrás mover tu ficha cuando sea tu turno.</p>
            ) : (
              <>
                <p className="map-turn-text">
                  <strong>Es tu turno.</strong>{" "}
                  {remainingCells > 0 ? (
                    <>
                      Te quedan <strong>{remainingCells * FEET_PER_CELL} pies</strong> ({remainingCells}{" "}
                      {remainingCells === 1 ? "cuadro" : "cuadros"}) de {turnCells * FEET_PER_CELL}
                      {dashing ? " corriendo" : ""}
                      {mySpeed === null ? " (velocidad de 30: no tienes personaje ligado)" : ""}
                      {stood ? "; ya gastaste la mitad al levantarte" : ""}. Puedes repartirlos: avanza, haz tu acción y
                      sigue.
                    </>
                  ) : (
                    <>Ya usaste todo tu movimiento de este turno.</>
                  )}
                </p>
                <button
                  type="button"
                  className={dashing ? "button small button-primary" : "button small"}
                  aria-pressed={dashing}
                  onClick={() => setDash({ key: moveKey, on: !dashing })}
                >
                  {dashing ? "Correr: sí (usa tu acción)" : "Correr (Carrera, doble de velocidad)"}
                </button>
              </>
            )}
          </div>
        )}
        {image.error && <p className="level-up-banner">{image.error}</p>}
        {placing ? (
          <div className="map-actions">
            <p className="hint">Toca el cuadro donde quieres poner tu ficha.</p>
            <button type="button" className="button small" onClick={() => setPlacing(false)}>
              Cancelar
            </button>
          </div>
        ) : myToken ? (
          !inCombat && (
            <div className="map-actions">
              <p className="hint">
                Fuera de combate puedes mover tu ficha libremente. Todos la ven moverse al instante.
              </p>
              <button type="button" className="button small" onClick={() => run(() => deleteToken(myToken.id))}>
                Quitar mi ficha
              </button>
            </div>
          )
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
                tool={tool}
                onPaint={handlePaint}
                drawings={map.drawings}
                walls={map.walls}
                drawColor={drawColor}
                onDraw={handleDraw}
                onWall={handleWall}
                onUnwall={handleUnwall}
                fog={fogOn ? { revealed, opaque: false } : null}
                difficult={difficult}
                turnTokenId={turnToken?.id ?? null}
                tokenExtras={tokenExtras}
              />
              <MapTools tool={tool} onChange={setTool} isDm fogOn={fogOn} />
              {tool === "draw" && (
                <div className="map-colors" role="group" aria-label="Color del lápiz">
                  {DRAWING_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      className="map-color"
                      style={{ background: color }}
                      aria-pressed={drawColor === color}
                      aria-label={`Color ${color}`}
                      onClick={() => setDrawColor(color)}
                    />
                  ))}
                  <button
                    type="button"
                    className="button small"
                    disabled={map.drawings.length === 0}
                    onClick={() => saveMapCells({ drawings: map.drawings.slice(0, -1) })}
                  >
                    Deshacer trazo
                  </button>
                  <button
                    type="button"
                    className="button small"
                    disabled={map.drawings.length === 0}
                    onClick={() => {
                      if (window.confirm("¿Borrar todos los dibujos de este mapa?")) saveMapCells({ drawings: [] });
                    }}
                  >
                    Borrar dibujos
                  </button>
                </div>
              )}
              {(tool === "wall" || tool === "unwall") && map.walls.length > 0 && (
                <div className="map-actions">
                  <span className="hint">
                    {map.walls.length} {map.walls.length === 1 ? "pared" : "paredes"}. Solo tú las ves; los jugadores no
                    pueden cruzarlas con su ficha.
                  </span>
                  <button
                    type="button"
                    className="button small"
                    onClick={() => {
                      if (window.confirm("¿Quitar todas las paredes de este mapa?")) saveMapCells({ walls: [] });
                    }}
                  >
                    Quitar todas las paredes
                  </button>
                </div>
              )}
              {image.error && <p className="level-up-banner">{image.error}</p>}
              {message && <p className="level-up-banner">{message}</p>}

              {selected ? (
                <SelectedToken
                  token={selected}
                  onDone={() => setSelectedId(null)}
                  run={run}
                  enemies={entries.filter((entry) => !entry.user_id)}
                />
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
              <FogAndTerrain map={map} onSave={saveMapCells} />
              <InitiativeTokens map={map} tokens={mapTokens} entries={entries} tableId={table.id} run={run} />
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
      <GenerateMapForm
        tableId={table.id}
        mapCount={maps.length}
        onCreated={(created) => {
          setChosenId(created.id);
          reload();
        }}
      />
    </div>
  );
}

type Run = (action: () => Promise<void>, done?: string) => void;

function SelectedToken({
  token,
  onDone,
  run,
  enemies,
}: {
  token: MapToken;
  onDone: () => void;
  run: Run;
  enemies: InitiativeEntry[];
}) {
  return (
    <div className="map-selected">
      <strong>{token.label}</strong>
      {token.kind !== "player" && enemies.length > 0 && (
        <label className="field map-inline-field">
          <span>En la iniciativa</span>
          <select
            value={token.entry_id ?? ""}
            onChange={(event) => run(() => updateToken(token.id, { entry_id: event.target.value || null }))}
          >
            <option value="">Sin ligar</option>
            {enemies.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.name}
              </option>
            ))}
          </select>
        </label>
      )}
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

// Herramientas del tablero: mover, medir y, para el DM, pintar niebla y terreno difícil.
function MapTools({
  tool,
  onChange,
  isDm,
  fogOn,
}: {
  tool: MapTool;
  onChange: (tool: MapTool) => void;
  isDm: boolean;
  fogOn: boolean;
}) {
  const options: { value: MapTool; label: string; hint: string }[] = [
    { value: "move", label: "Mover", hint: "Arrastra fichas o el mapa." },
    { value: "measure", label: "Medir", hint: "Arrastra de un cuadro a otro para ver la distancia." },
  ];
  if (isDm) {
    if (fogOn) {
      options.push(
        { value: "reveal", label: "Revelar", hint: "Arrastra sobre los cuadros que tus jugadores ya pueden ver." },
        { value: "hide", label: "Cubrir", hint: "Arrastra para volver a cubrir con niebla." },
      );
    }
    options.push(
      { value: "difficult", label: "Terreno difícil", hint: "Arrastra: moverse ahí cuesta el doble." },
      { value: "clear", label: "Quitar terreno", hint: "Arrastra para quitar el terreno difícil." },
      { value: "draw", label: "Dibujar", hint: "Dibuja a mano sobre el mapa: todos lo ven." },
      {
        value: "wall",
        label: "Pared",
        hint: "Arrastra de una esquina a otra: los jugadores no pueden cruzar las paredes.",
      },
      { value: "unwall", label: "Quitar pared", hint: "Toca una pared para quitarla." },
    );
  }
  const active = options.find((option) => option.value === tool) ?? options[0];
  return (
    <div className="map-tools">
      <div className="mode-switch" role="group" aria-label="Herramienta del mapa">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={active.value === option.value}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
      <p className="hint">{active.hint}</p>
    </div>
  );
}

// Niebla de guerra y terreno difícil del mapa (solo el DM).
function FogAndTerrain({
  map,
  onSave,
}: {
  map: BattleMap;
  onSave: (changes: { fog_enabled?: boolean; fog_revealed?: string[]; difficult?: string[] }) => void;
}) {
  return (
    <details className="map-more" open={map.fog_enabled}>
      <summary>Niebla de guerra y terreno</summary>
      <div className="mode-switch" role="group" aria-label="Niebla de guerra">
        {[
          { value: true, label: "Con niebla" },
          { value: false, label: "Sin niebla" },
        ].map((option) => (
          <button
            key={option.label}
            type="button"
            aria-pressed={map.fog_enabled === option.value}
            onClick={() => onSave({ fog_enabled: option.value })}
          >
            {option.label}
          </button>
        ))}
      </div>
      {map.fog_enabled ? (
        <>
          <p className="hint">
            Tus jugadores solo ven los cuadros revelados (y las fichas que hay en ellos). Tú ves la niebla transparente.
            Usa "Revelar" y "Cubrir" debajo del mapa.
          </p>
          <div className="map-actions">
            <button type="button" className="button small" onClick={() => onSave({ fog_revealed: allCells(map) })}>
              Revelar todo
            </button>
            <button type="button" className="button small" onClick={() => onSave({ fog_revealed: [] })}>
              Cubrir todo
            </button>
          </div>
        </>
      ) : (
        <p className="hint">Con niebla, el mapa empieza cubierto y tú vas revelando lo que exploran.</p>
      )}
      <p className="hint">
        Terreno difícil: {map.difficult.length} {map.difficult.length === 1 ? "cuadro" : "cuadros"}. Se pinta con
        "Terreno difícil" debajo del mapa; moverse ahí cuesta el doble.
      </p>
      {map.difficult.length > 0 && (
        <button type="button" className="button small" onClick={() => onSave({ difficult: [] })}>
          Quitar todo el terreno difícil
        </button>
      )}
    </details>
  );
}

// Poner en el mapa las criaturas del combate, ligadas a su lugar en la iniciativa.
function InitiativeTokens({
  map,
  tokens,
  entries,
  tableId,
  run,
}: {
  map: BattleMap;
  tokens: MapToken[];
  entries: InitiativeEntry[];
  tableId: string;
  run: Run;
}) {
  const missing = entries.filter((entry) => !entry.user_id && !tokens.some((token) => token.entry_id === entry.id));
  if (entries.length === 0) return null;

  async function placeAll() {
    const monsters = missing.some((entry) => entry.monster_id)
      ? (await import("../../content/srd/monsters")).SRD_MONSTERS
      : [];
    const placed: Pick<MapToken, "x" | "y">[] = [...tokens];
    const center = {
      x: (map.width / 2 - map.grid_offset_x) / map.grid_size,
      y: (map.height / 2 - map.grid_offset_y) / map.grid_size,
    };
    for (const entry of missing) {
      const monster = monsters.find((item) => item.id === entry.monster_id);
      const size = monster ? sizeCells(monster.size) : 1;
      const spot = freeSpotNear(center, placed);
      placed.push(spot);
      await addToken({
        mapId: map.id,
        tableId,
        kind: "enemy",
        label: entry.name,
        x: spot.x,
        y: spot.y,
        size,
        color: ENEMY_COLOR,
        entryId: entry.id,
      });
    }
  }

  return (
    <div className="map-add-enemy">
      <h3>Criaturas del combate</h3>
      {missing.length > 0 ? (
        <>
          <p className="hint">
            {missing.length} {missing.length === 1 ? "criatura de la iniciativa no tiene" : "criaturas no tienen"} ficha
            en este mapa. Se ponen ligadas: se resaltan en su turno y ves sus PG y estados.
          </p>
          <button
            type="button"
            className="button"
            onClick={() => run(placeAll, "Listo: arrastra cada ficha a su lugar.")}
          >
            Poner fichas de la iniciativa
          </button>
        </>
      ) : (
        <p className="hint">Todas las criaturas de la iniciativa ya tienen ficha en este mapa.</p>
      )}
    </div>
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

// Lo que el jugador ya hizo en este turno se recuerda en el aparato (si recarga la página, sigue igual).
function readValue(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeValue(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // sin almacenamiento (modo privado): solo dura mientras la página siga abierta
  }
}

// PG de las criaturas para el DM: se leen al cambiar la iniciativa y cada 15 segundos.
function useMapEnemyHp(tableId: string, isDm: boolean, entries: InitiativeEntry[]): Map<string, EnemyHp> {
  const [hp, setHp] = useState<Map<string, EnemyHp>>(() => new Map());
  const [tick, setTick] = useState(0);
  const key = entries.map((entry) => entry.id).join(",");
  useEffect(() => {
    if (!isDm) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") setTick((value) => value + 1);
    }, 15000);
    return () => window.clearInterval(timer);
  }, [isDm]);
  useEffect(() => {
    if (!isDm || !key) return;
    let cancelled = false;
    listEnemyHp(tableId)
      .then((result) => {
        if (!cancelled) setHp(result);
      })
      .catch(() => undefined); // sin iniciativa-3.sql: no hay PG que mostrar
    return () => {
      cancelled = true;
    };
  }, [tableId, isDm, key, tick]);
  return hp;
}

// Generador: mazmorra, cueva o bosque a partir de una semilla. Se dibuja aquí mismo, se sube como
// cualquier mapa y ya trae la cuadrícula ajustada, las paredes y el terreno difícil.
function GenerateMapForm({
  tableId,
  mapCount,
  onCreated,
}: {
  tableId: string;
  mapCount: number;
  onCreated: (map: BattleMap) => void;
}) {
  const [kind, setKind] = useState<GeneratedKind>("dungeon");
  const [sizeIndex, setSizeIndex] = useState(1);
  const [seed, setSeed] = useState(() => randomSeed());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const previewRef = useRef<HTMLDivElement>(null);
  const limits = limitsFor();
  const size = GENERATED_SIZES[sizeIndex];
  const cleanSeed = seed.trim() || "grimorio";
  const kindLabel = GENERATED_KINDS.find((option) => option.value === kind)?.label ?? "Mapa";

  // Vista previa: se vuelve a dibujar al cambiar el tipo, el tamaño o la semilla.
  useEffect(() => {
    const box = previewRef.current;
    if (!box) return;
    const generated = generateMap(kind, size.cols, size.rows, cleanSeed);
    const canvas = renderGeneratedMap(generated, 16);
    canvas.className = "map-generated-preview";
    box.replaceChildren(canvas);
  }, [kind, size.cols, size.rows, cleanSeed]);

  async function handleCreate() {
    setBusy(true);
    setMessage("Dibujando y subiendo el mapa…");
    try {
      const generated = generateMap(kind, size.cols, size.rows, cleanSeed);
      const cell = cellPixels(size.cols, size.rows, limits.mapImageMaxSide);
      const name = `${kindLabel} ${cleanSeed}`.slice(0, 60);
      const file = await canvasToFile(renderGeneratedMap(generated, cell), name);
      const created = await uploadMap(tableId, file, name, mapCount);
      // La imagen no se achica (ya cabe en el límite): la cuadrícula coincide exacto.
      const settings = {
        grid_size: cell,
        grid_offset_x: 0,
        grid_offset_y: 0,
        walls: wallsOf(generated),
        difficult: difficultOf(generated),
      };
      try {
        await updateMap(created.id, settings);
        setMessage("Listo: el mapa ya trae cuadrícula, paredes y terreno difícil.");
      } catch {
        // Sin mapas-3.sql no se guardan las paredes; al menos la cuadrícula.
        await updateMap(created.id, { grid_size: cell, grid_offset_x: 0, grid_offset_y: 0 });
        setMessage("Mapa creado. Para que traiga paredes y terreno difícil, corre supabase/mapas-3.sql.");
      }
      onCreated({ ...created, ...settings });
      setSeed(randomSeed());
    } catch (createError) {
      setMessage(createError instanceof Error ? createError.message : "No se pudo crear el mapa.");
    } finally {
      setBusy(false);
    }
  }

  if (mapCount >= limits.mapsPerTable) return null;
  return (
    <div className="map-upload map-generate">
      <h3>Generar un mapa</h3>
      <div className="map-add-row">
        <label className="field">
          <span>Tipo</span>
          <select value={kind} onChange={(event) => setKind(event.target.value as GeneratedKind)}>
            {GENERATED_KINDS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Tamaño</span>
          <select value={sizeIndex} onChange={(event) => setSizeIndex(Number(event.target.value))}>
            {GENERATED_SIZES.map((option, index) => (
              <option key={option.label} value={index}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Semilla</span>
          <input value={seed} maxLength={40} onChange={(event) => setSeed(event.target.value)} />
        </label>
      </div>
      <div ref={previewRef} className="map-generated-box" aria-label="Vista previa del mapa generado" />
      <div className="map-actions">
        <button type="button" className="button small" onClick={() => setSeed(randomSeed())} disabled={busy}>
          Otro
        </button>
        <button type="button" className="button button-primary" onClick={() => void handleCreate()} disabled={busy}>
          Usar este mapa
        </button>
      </div>
      <p className="hint">
        La misma semilla da siempre el mismo mapa: compártela para repetirlo. Se crea sin internet y sin IA.
      </p>
      {message && <p className="level-up-banner">{message}</p>}
    </div>
  );
}
