import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  cellDistance,
  cellsInRect,
  nearestCorner,
  type Drawing,
  type Wall,
  clampToMap,
  FEET_PER_CELL,
  fitScale,
  gridToImage,
  imageToGrid,
  snapToGrid,
  tokenInitials,
  zoomAround,
  type BattleMap,
  type MapToken,
  type Point,
} from "../../models/battleMap";

// El tablero: muestra la imagen del mapa, la cuadrícula y las fichas.
// Arrastrar el fondo mueve la vista; la rueda o pellizcar acerca y aleja;
// arrastrar una ficha (si es tuya, o si eres el DM) la mueve y al soltarla se acomoda al cuadro.

interface MapBoardProps {
  map: BattleMap;
  imageUrl: string | null;
  tokens: MapToken[];
  canMove: (token: MapToken) => boolean;
  onMove: (token: MapToken, x: number, y: number) => void;
  selectedId?: string | null;
  onSelect?: (token: MapToken | null) => void;
  // Modo "poner ficha": el siguiente toque en el mapa elige el cuadro.
  placing?: { size: number } | null;
  onPlace?: (cell: Point) => void;
  // Cuántos cuadros puede avanzar una ficha (null = sin límite). Se dibuja su alcance al arrastrarla
  // y, si la sueltas más lejos, regresa a su lugar.
  moveLimit?: (token: MapToken) => number | null;
  onMoveTooFar?: (token: MapToken, limit: number) => void;
  // Lo que cuesta llegar a un cuadro (el terreno difícil cuenta doble). Si no se da, cuenta cuadros.
  moveCostFor?: (token: MapToken, target: Point) => number;
  // Herramienta activa: mover (normal), medir, o las del DM para pintar niebla y terreno.
  tool?: MapTool;
  onPaint?: (cells: string[], tool: PaintTool) => void;
  // Niebla de guerra: cuadros revelados. opaque = el jugador no ve nada debajo; el DM la ve transparente.
  fog?: { revealed: Set<string>; opaque: boolean } | null;
  difficult?: Set<string>;
  // La ficha de quien tiene el turno se resalta; el DM ve PG y estados de sus criaturas.
  turnTokenId?: string | null;
  tokenExtras?: (token: MapToken) => TokenExtras | null;
  // Dibujos del DM (los ven todos) y paredes (solo se dibujan si se pasan: las ve el DM).
  drawings?: Drawing[];
  walls?: Wall[] | null;
  drawColor?: string;
  onDraw?: (points: Point[]) => void;
  onWall?: (wall: Wall) => void;
  onUnwall?: (point: Point) => void;
}

export type PaintTool = "reveal" | "hide" | "difficult" | "clear";
export type DrawTool = "draw" | "wall" | "unwall";
export type MapTool = "move" | "measure" | PaintTool | DrawTool;

export interface TokenExtras {
  hpPercent?: number; // solo el DM
  conditions?: string[]; // nombres para mostrar
  defeated?: boolean;
}

interface View {
  scale: number;
  x: number;
  y: number;
}

type Gesture =
  | { kind: "pan"; startX: number; startY: number; viewX: number; viewY: number; moved: boolean }
  | { kind: "token"; token: MapToken; startGrid: Point; moved: boolean }
  | { kind: "pinch"; startDistance: number; startScale: number }
  | { kind: "area"; start: Point } // medir o pintar: desde el cuadro donde empezó el dedo
  | { kind: "stroke" } // lápiz del DM
  | null;

const TAP_TOLERANCE = 6; // píxeles: menos que esto es un toque, no un arrastre

export function MapBoard({
  map,
  imageUrl,
  tokens,
  canMove,
  onMove,
  selectedId,
  onSelect,
  placing,
  onPlace,
  moveLimit,
  onMoveTooFar,
  moveCostFor,
  tool = "move",
  onPaint,
  fog = null,
  difficult,
  turnTokenId = null,
  tokenExtras,
  drawings = [],
  walls = null,
  drawColor = "#f0c36a",
  onDraw,
  onWall,
  onUnwall,
}: MapBoardProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>({ scale: 0.3, x: 0, y: 0 });
  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef<Gesture>(null);
  const [dragPos, setDragPos] = useState<{ id: string; x: number; y: number } | null>(null);
  // Medir o pintar: los dos cuadros de la esquina (se queda la última medida a la vista).
  const [area, setArea] = useState<{ tool: MapTool; start: Point; end: Point; done: boolean } | null>(null);
  const [stroke, setStroke] = useState<Point[] | null>(null);
  const shownArea = area?.tool === tool ? area : null; // al cambiar de herramienta se borra la medida
  const costOf = (token: MapToken, target: Point) => moveCostFor?.(token, target) ?? cellDistance(token, target);

  // Encaja el mapa completo en la caja.
  const fit = useCallback(() => {
    const box = boxRef.current;
    if (!box) return;
    const rect = box.getBoundingClientRect();
    const scale = fitScale({ width: rect.width, height: rect.height }, map) * 0.98;
    setView({ scale, x: (rect.width - map.width * scale) / 2, y: (rect.height - map.height * scale) / 2 });
  }, [map]);

  useLayoutEffect(() => {
    fit();
  }, [fit, map.id]);

  // Coordenadas de pantalla → posición dentro de la caja.
  function local(event: { clientX: number; clientY: number }): Point {
    const rect = boxRef.current?.getBoundingClientRect();
    return { x: event.clientX - (rect?.left ?? 0), y: event.clientY - (rect?.top ?? 0) };
  }

  // Posición dentro de la caja → cuadros del mapa.
  function toGrid(point: Point): Point {
    const v = view;
    return imageToGrid({ x: (point.x - v.x) / v.scale, y: (point.y - v.y) / v.scale }, map);
  }

  // Rueda del ratón: acercar o alejar alrededor del puntero.
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = box.getBoundingClientRect();
      const anchor = { x: event.clientX - rect.left, y: event.clientY - rect.top };
      setView((current) => zoomAround(current, current.scale * Math.exp(-event.deltaY * 0.0015), anchor));
    };
    box.addEventListener("wheel", onWheel, { passive: false });
    return () => box.removeEventListener("wheel", onWheel);
  }, []);

  // Los dos dedos del pellizco. Se leen al momento: si un dedo ya se levantó, no hay pellizco.
  function pinchPoints(): [Point, Point] | null {
    const [a, b] = [...pointers.current.values()];
    return a && b ? [a, b] : null;
  }

  function handleBoxDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    boxRef.current?.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, local(event));
    const pair = pointers.current.size === 2 ? pinchPoints() : null;
    if (pair) {
      // Dos dedos: pellizcar para acercar (cancela cualquier arrastre, medida o pintura).
      setDragPos(null);
      if (gesture.current?.kind === "area") setArea(null);
      if (gesture.current?.kind === "stroke") setStroke(null);
      const [a, b] = pair;
      gesture.current = { kind: "pinch", startDistance: Math.hypot(a.x - b.x, a.y - b.y), startScale: view.scale };
      return;
    }
    if (gesture.current?.kind === "token") return; // empezó sobre una ficha
    const point = local(event);
    if (tool === "draw") {
      gesture.current = { kind: "stroke" };
      setStroke([toGrid(point)]);
      return;
    }
    if (tool === "wall" || tool === "unwall") {
      const corner = tool === "wall" ? nearestCorner(toGrid(point)) : toGrid(point);
      gesture.current = { kind: "area", start: corner };
      setArea({ tool, start: corner, end: corner, done: false });
      return;
    }
    if (tool !== "move") {
      // Medir o pintar con un dedo (con dos se sigue pudiendo acercar).
      const cell = floorPoint(toGrid(point));
      gesture.current = { kind: "area", start: cell };
      setArea({ tool, start: cell, end: cell, done: false });
      return;
    }
    gesture.current = { kind: "pan", startX: point.x, startY: point.y, viewX: view.x, viewY: view.y, moved: false };
  }

  function handleTokenDown(event: ReactPointerEvent<HTMLButtonElement>, token: MapToken) {
    if (placing || tool !== "move" || !canMove(token)) return; // no se puede mover: el toque sigue al fondo (mover la vista)
    gesture.current = { kind: "token", token, startGrid: toGrid(local(event)), moved: false };
  }

  function handleMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (!pointers.current.has(event.pointerId)) return;
    const point = local(event);
    pointers.current.set(event.pointerId, point);
    const current = gesture.current;
    if (!current) return;
    if (current.kind === "pinch") {
      // Se calcula aquí y no dentro de setView: React puede correr esa función después,
      // cuando un dedo ya se levantó, y eso tumbaba la página.
      const pair = pinchPoints();
      if (!pair) return;
      const [a, b] = pair;
      const ratio = Math.hypot(a.x - b.x, a.y - b.y) / Math.max(1, current.startDistance);
      const nextScale = current.startScale * ratio;
      const center = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      if (!Number.isFinite(nextScale)) return;
      setView((v) => zoomAround(v, nextScale, center));
      return;
    }
    if (current.kind === "stroke") {
      const next = toGrid(point);
      setStroke((value) => (value ? [...value, next] : value));
      return;
    }
    if (current.kind === "area") {
      const grid = toGrid(point);
      const cell = tool === "wall" ? nearestCorner(grid) : tool === "unwall" ? grid : floorPoint(grid);
      setArea((value) => (value ? { ...value, end: cell } : value));
      return;
    }
    if (current.kind === "pan") {
      const dx = point.x - current.startX;
      const dy = point.y - current.startY;
      if (!current.moved && Math.hypot(dx, dy) < TAP_TOLERANCE) return;
      current.moved = true;
      setView((v) => ({ ...v, x: current.viewX + dx, y: current.viewY + dy }));
      return;
    }
    if (current.kind === "token") {
      const grid = toGrid(point);
      const dx = grid.x - current.startGrid.x;
      const dy = grid.y - current.startGrid.y;
      if (!current.moved && Math.hypot(dx, dy) * map.grid_size * view.scale < TAP_TOLERANCE) return;
      current.moved = true;
      setDragPos({ id: current.token.id, x: current.token.x + dx, y: current.token.y + dy });
    }
  }

  function handleUp(event: ReactPointerEvent<HTMLDivElement>) {
    pointers.current.delete(event.pointerId);
    const current = gesture.current;
    if (current?.kind === "pinch") {
      // Al soltar un dedo se sigue moviendo la vista con el otro.
      const [rest] = [...pointers.current.values()];
      if (rest) {
        gesture.current = { kind: "pan", startX: rest.x, startY: rest.y, viewX: view.x, viewY: view.y, moved: true };
      } else gesture.current = null;
      return;
    }
    gesture.current = null;
    if (current?.kind === "stroke") {
      if (stroke && stroke.length > 1) onDraw?.(stroke);
      setStroke(null);
      return;
    }
    if (current?.kind === "area" && area && (area.tool === "wall" || area.tool === "unwall")) {
      if (area.tool === "wall" && (area.start.x !== area.end.x || area.start.y !== area.end.y)) {
        onWall?.({ x1: area.start.x, y1: area.start.y, x2: area.end.x, y2: area.end.y });
      }
      if (area.tool === "unwall") onUnwall?.(area.end);
      setArea(null);
      return;
    }
    if (current?.kind === "area") {
      if (area && isPaintTool(area.tool) && onPaint) {
        onPaint(cellsInRect(area.start, area.end), area.tool);
        setArea(null);
      } else setArea((value) => (value ? { ...value, done: true } : value));
      return;
    }
    if (current?.kind === "token") {
      if (current.moved && dragPos) {
        const snapped = snappedDrop(current.token, dragPos);
        const limit = moveLimit?.(current.token) ?? null;
        if (limit !== null && costOf(current.token, snapped) > limit) onMoveTooFar?.(current.token, limit);
        else if (snapped.x !== current.token.x || snapped.y !== current.token.y)
          onMove(current.token, snapped.x, snapped.y);
      } else onSelect?.(current.token);
      setDragPos(null);
      return;
    }
    if (current?.kind === "pan" && !current.moved) {
      // Un toque en el fondo: poner ficha (si está en ese modo) o quitar la selección.
      if (placing && onPlace) {
        const cell = clampToMap(snapToGrid(toGrid(local(event)), placing.size), placing.size, map);
        onPlace(cell);
      } else onSelect?.(null);
    }
  }

  // Dónde quedaría la ficha al soltarla: acomodada al cuadro y dentro del mapa.
  function snappedDrop(token: MapToken, position: Point): Point {
    const size = token.size;
    return clampToMap(snapToGrid({ x: position.x + size / 2, y: position.y + size / 2 }, size), size, map);
  }

  // Mientras arrastras tu ficha: hasta dónde llegas y cuántos cuadros llevas.
  const dragged = dragPos ? tokens.find((token) => token.id === dragPos.id) : undefined;
  const dragLimit = dragged ? (moveLimit?.(dragged) ?? null) : null;
  const dragTarget = dragged && dragPos ? snappedDrop(dragged, dragPos) : null;
  const dragCells = dragged && dragTarget ? costOf(dragged, dragTarget) : 0;
  const tooFar = dragLimit !== null && dragCells > dragLimit;

  function zoomBy(factor: number) {
    const rect = boxRef.current?.getBoundingClientRect();
    const anchor = { x: (rect?.width ?? 0) / 2, y: (rect?.height ?? 0) / 2 };
    setView((v) => zoomAround(v, v.scale * factor, anchor));
  }

  const cellOnScreen = map.grid_size * view.scale;
  const strokeWidth = Math.max(0.5, 1 / view.scale);

  return (
    <div className="map-board-wrap">
      <div
        ref={boxRef}
        className={placing || tool !== "move" ? "map-board placing" : "map-board"}
        style={{ aspectRatio: `${map.width} / ${map.height}` }}
        onPointerDown={handleBoxDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onPointerCancel={handleUp}
        onLostPointerCapture={(event) => pointers.current.delete(event.pointerId)}
        role="application"
        aria-label={`Mapa ${map.name}. Arrastra para moverte y usa la rueda o pellizca para acercar.`}
      >
        <div
          className="map-layer"
          style={{
            width: map.width,
            height: map.height,
            transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
          }}
        >
          {imageUrl ? (
            <img className="map-image" src={imageUrl} alt="" draggable={false} width={map.width} height={map.height} />
          ) : (
            <div className="map-image map-image-loading" />
          )}
          {map.show_grid && (
            <svg className="map-grid" width={map.width} height={map.height} aria-hidden="true">
              <defs>
                <pattern
                  id={`grid-${map.id}`}
                  patternUnits="userSpaceOnUse"
                  width={map.grid_size}
                  height={map.grid_size}
                  x={map.grid_offset_x}
                  y={map.grid_offset_y}
                >
                  <path
                    d={`M ${map.grid_size} 0 L 0 0 0 ${map.grid_size}`}
                    fill="none"
                    stroke="rgb(234 244 241 / 0.32)"
                    strokeWidth={strokeWidth}
                  />
                </pattern>
              </defs>
              <rect width={map.width} height={map.height} fill={`url(#grid-${map.id})`} />
            </svg>
          )}
          {difficult && difficult.size > 0 && (
            <svg className="map-cells" width={map.width} height={map.height} aria-hidden="true">
              <defs>
                <pattern
                  id={`rough-${map.id}`}
                  patternUnits="userSpaceOnUse"
                  width={map.grid_size / 4}
                  height={map.grid_size / 4}
                  patternTransform="rotate(45)"
                >
                  <rect width={map.grid_size / 4} height={map.grid_size / 4} fill="rgb(240 195 106 / 0.18)" />
                  <line
                    x1="0"
                    y1="0"
                    x2="0"
                    y2={map.grid_size / 4}
                    stroke="rgb(240 195 106 / 0.75)"
                    strokeWidth={Math.max(1.5, map.grid_size / 22)}
                  />
                </pattern>
              </defs>
              <path d={cellsPath(difficult, map)} fill={`url(#rough-${map.id})`} />
            </svg>
          )}
          {fog && (
            <svg
              className={fog.opaque ? "map-cells map-fog is-opaque" : "map-cells map-fog"}
              width={map.width}
              height={map.height}
              aria-hidden="true"
            >
              <defs>
                <mask id={`fog-${map.id}`}>
                  <rect width={map.width} height={map.height} fill="white" />
                  <path d={cellsPath(fog.revealed, map)} fill="black" />
                </mask>
              </defs>
              <rect className="map-fog-cover" width={map.width} height={map.height} mask={`url(#fog-${map.id})`} />
            </svg>
          )}
          {(drawings.length > 0 || stroke || (walls && walls.length > 0) || shownArea?.tool === "wall") && (
            <svg className="map-cells map-drawings" width={map.width} height={map.height} aria-hidden="true">
              {drawings.map((drawing) => (
                <polyline
                  key={drawing.id}
                  points={pointsAttr(drawing.points, map)}
                  stroke={drawing.color}
                  strokeWidth={drawing.width * map.grid_size}
                />
              ))}
              {stroke && (
                <polyline
                  points={pointsAttr(
                    stroke.flatMap((point) => [point.x, point.y]),
                    map,
                  )}
                  stroke={drawColor}
                  strokeWidth={0.08 * map.grid_size}
                />
              )}
              {walls?.map((wall, index) => (
                <line
                  key={index}
                  className="map-wall"
                  {...wallAttrs(wall, map)}
                  strokeWidth={Math.max(3, map.grid_size / 12)}
                />
              ))}
              {shownArea?.tool === "wall" && (
                <line
                  className="map-wall is-preview"
                  {...wallAttrs(
                    { x1: shownArea.start.x, y1: shownArea.start.y, x2: shownArea.end.x, y2: shownArea.end.y },
                    map,
                  )}
                  strokeWidth={Math.max(3, map.grid_size / 12)}
                />
              )}
            </svg>
          )}
          {shownArea && isPaintTool(shownArea.tool) && <AreaOverlay area={shownArea} map={map} scale={view.scale} />}
          {shownArea?.tool === "measure" && <AreaOverlay area={shownArea} map={map} scale={view.scale} />}
          {dragged && dragLimit !== null && (
            <div
              className="map-move-range"
              style={{
                left: gridToImage({ x: dragged.x - dragLimit, y: dragged.y - dragLimit }, map).x,
                top: gridToImage({ x: dragged.x - dragLimit, y: dragged.y - dragLimit }, map).y,
                width: (dragLimit * 2 + dragged.size) * map.grid_size,
                height: (dragLimit * 2 + dragged.size) * map.grid_size,
                borderWidth: Math.max(2, 2 / view.scale),
              }}
              aria-hidden="true"
            />
          )}
          {dragged && dragTarget && (
            <div
              className={tooFar ? "map-drop-cell is-too-far" : "map-drop-cell"}
              style={{
                left: gridToImage(dragTarget, map).x,
                top: gridToImage(dragTarget, map).y,
                width: dragged.size * map.grid_size,
                height: dragged.size * map.grid_size,
                borderWidth: Math.max(2, 2 / view.scale),
              }}
              aria-hidden="true"
            />
          )}
          {tokens.map((token) => {
            const position = dragPos?.id === token.id ? dragPos : token;
            const corner = gridToImage(position, map);
            const side = token.size * map.grid_size;
            const extras = tokenExtras?.(token) ?? null;
            const conditionText = extras?.conditions?.length ? ` · ${extras.conditions.join(", ")}` : "";
            const classes = [
              "map-token",
              `map-token-${token.kind}`,
              token.hidden ? "is-hidden" : "",
              selectedId === token.id ? "is-selected" : "",
              dragPos?.id === token.id ? "is-dragging" : "",
              canMove(token) ? "can-move" : "",
              turnTokenId === token.id ? "is-turn" : "",
              extras?.defeated ? "is-defeated" : "",
            ]
              .filter(Boolean)
              .join(" ");
            return (
              <button
                key={token.id}
                type="button"
                className={classes}
                style={{
                  left: corner.x,
                  top: corner.y,
                  width: side,
                  height: side,
                  fontSize: side * (token.size < 1 ? 0.42 : 0.36),
                  ["--token-color" as string]: token.color,
                }}
                onPointerDown={(event) => handleTokenDown(event, token)}
                aria-label={`${token.label}${token.hidden ? " (escondida)" : ""}${turnTokenId === token.id ? " (su turno)" : ""}${conditionText}`}
                title={`${token.label}${conditionText}`}
              >
                <span className="map-token-initials">{tokenInitials(token.label)}</span>
                {cellOnScreen >= 34 && <span className="map-token-name">{token.label}</span>}
                {extras?.hpPercent !== undefined && (
                  <span className="map-token-hp" aria-hidden="true">
                    <span style={{ width: `${extras.hpPercent}%` }} />
                  </span>
                )}
                {extras?.conditions && extras.conditions.length > 0 && (
                  <span className="map-token-conditions" aria-hidden="true">
                    {extras.conditions.length}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
      {shownArea?.tool === "measure" && !dragged && (
        <div className="map-move-badge" aria-live="polite">
          {cellDistance(shownArea.start, shownArea.end) * FEET_PER_CELL} pies (
          {cellDistance(shownArea.start, shownArea.end)}{" "}
          {cellDistance(shownArea.start, shownArea.end) === 1 ? "cuadro" : "cuadros"})
        </div>
      )}
      {dragged && (
        <div className={tooFar ? "map-move-badge is-too-far" : "map-move-badge"} aria-live="polite">
          {dragCells} {dragCells === 1 ? "cuadro" : "cuadros"} ({dragCells * FEET_PER_CELL} pies)
          {dragLimit !== null && ` de ${dragLimit} que te quedan`}
          {tooFar && " · demasiado lejos"}
        </div>
      )}
      <div className="map-zoom" role="group" aria-label="Acercar o alejar el mapa">
        <button type="button" className="button small" onClick={() => zoomBy(1.25)} aria-label="Acercar">
          +
        </button>
        <button type="button" className="button small" onClick={() => zoomBy(0.8)} aria-label="Alejar">
          −
        </button>
        <button type="button" className="button small" onClick={fit}>
          Ajustar
        </button>
      </div>
    </div>
  );
}

function isPaintTool(tool: MapTool): tool is PaintTool {
  return tool === "reveal" || tool === "hide" || tool === "difficult" || tool === "clear";
}

// Puntos de un trazo (en cuadros) → atributo "points" del SVG (en píxeles de la imagen).
function pointsAttr(points: number[], map: BattleMap): string {
  const out: string[] = [];
  for (let i = 0; i + 1 < points.length; i += 2) {
    const pixel = gridToImage({ x: points[i], y: points[i + 1] }, map);
    out.push(`${pixel.x},${pixel.y}`);
  }
  return out.join(" ");
}

function wallAttrs(wall: Wall, map: BattleMap) {
  const a = gridToImage({ x: wall.x1, y: wall.y1 }, map);
  const b = gridToImage({ x: wall.x2, y: wall.y2 }, map);
  return { x1: a.x, y1: a.y, x2: b.x, y2: b.y };
}

function floorPoint(point: Point): Point {
  return { x: Math.floor(point.x), y: Math.floor(point.y) };
}

// Un solo trazo SVG con todos los cuadros de la lista (mucho más ligero que un rectángulo por cuadro).
function cellsPath(cells: Set<string>, map: BattleMap): string {
  const side = map.grid_size;
  let d = "";
  for (const cell of cells) {
    const [x, y] = cell.split(",").map(Number);
    const corner = gridToImage({ x, y }, map);
    d += `M${corner.x} ${corner.y}h${side}v${side}h${-side}z`;
  }
  return d;
}

// Lo que se está midiendo o pintando.
function AreaOverlay({
  area,
  map,
  scale,
}: {
  area: { tool: MapTool; start: Point; end: Point };
  map: BattleMap;
  scale: number;
}) {
  const stroke = Math.max(2, 2 / scale);
  if (area.tool === "measure") {
    const from = gridToImage({ x: area.start.x + 0.5, y: area.start.y + 0.5 }, map);
    const to = gridToImage({ x: area.end.x + 0.5, y: area.end.y + 0.5 }, map);
    return (
      <svg className="map-cells map-measure" width={map.width} height={map.height} aria-hidden="true">
        <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} strokeWidth={stroke * 1.5} />
        <circle cx={from.x} cy={from.y} r={stroke * 3} />
        <circle cx={to.x} cy={to.y} r={stroke * 3} />
      </svg>
    );
  }
  const corner = gridToImage({ x: Math.min(area.start.x, area.end.x), y: Math.min(area.start.y, area.end.y) }, map);
  const width = (Math.abs(area.end.x - area.start.x) + 1) * map.grid_size;
  const height = (Math.abs(area.end.y - area.start.y) + 1) * map.grid_size;
  return (
    <div
      className={`map-paint-preview is-${area.tool}`}
      style={{ left: corner.x, top: corner.y, width, height, borderWidth: stroke }}
    />
  );
}
