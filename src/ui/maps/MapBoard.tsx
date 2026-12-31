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
}: MapBoardProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>({ scale: 0.3, x: 0, y: 0 });
  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef<Gesture>(null);
  const [dragPos, setDragPos] = useState<{ id: string; x: number; y: number } | null>(null);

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
      // Dos dedos: pellizcar para acercar (cancela cualquier arrastre).
      setDragPos(null);
      const [a, b] = pair;
      gesture.current = { kind: "pinch", startDistance: Math.hypot(a.x - b.x, a.y - b.y), startScale: view.scale };
      return;
    }
    if (gesture.current?.kind === "token") return; // empezó sobre una ficha
    const point = local(event);
    gesture.current = { kind: "pan", startX: point.x, startY: point.y, viewX: view.x, viewY: view.y, moved: false };
  }

  function handleTokenDown(event: ReactPointerEvent<HTMLButtonElement>, token: MapToken) {
    if (placing || !canMove(token)) return; // no se puede mover: el toque sigue al fondo (mover la vista)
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
    if (current?.kind === "token") {
      if (current.moved && dragPos) {
        const snapped = snappedDrop(current.token, dragPos);
        const limit = moveLimit?.(current.token) ?? null;
        if (limit !== null && cellDistance(current.token, snapped) > limit) onMoveTooFar?.(current.token, limit);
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
  const dragCells = dragged && dragTarget ? cellDistance(dragged, dragTarget) : 0;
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
        className={placing ? "map-board placing" : "map-board"}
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
            const classes = [
              "map-token",
              `map-token-${token.kind}`,
              token.hidden ? "is-hidden" : "",
              selectedId === token.id ? "is-selected" : "",
              dragPos?.id === token.id ? "is-dragging" : "",
              canMove(token) ? "can-move" : "",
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
                aria-label={`${token.label}${token.hidden ? " (escondida)" : ""}`}
                title={token.label}
              >
                <span className="map-token-initials">{tokenInitials(token.label)}</span>
                {cellOnScreen >= 34 && <span className="map-token-name">{token.label}</span>}
              </button>
            );
          })}
        </div>
      </div>
      {dragged && (
        <div className={tooFar ? "map-move-badge is-too-far" : "map-move-badge"} aria-live="polite">
          {dragCells} {dragCells === 1 ? "cuadro" : "cuadros"} ({dragCells * FEET_PER_CELL} pies)
          {dragLimit !== null && ` de ${dragLimit}`}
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
