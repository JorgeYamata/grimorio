// Acomodo de los dados 3D: elige cuántas columnas usar y cuánto encogerlos para que quepan todos
// en la pantalla (a lo ancho y a lo alto), aunque se tiren muchos en un teléfono.

export const DIE_SPACING = 2.7; // separación entre dados a tamaño normal (unidades de la escena)
const MIN_SCALE = 0.22; // más chicos ya no se leen los números
const WIDTH_USE = 0.92; // márgenes a los lados
const HEIGHT_USE = 0.72; // deja libre la parte de abajo (bandeja de resultados) y un poco arriba

export interface DiceLayout {
  columns: number;
  rows: number;
  scale: number; // 1 = tamaño normal
  positions: { x: number; y: number }[];
}

export function layoutDice(count: number, visibleWidth: number, visibleHeight: number): DiceLayout {
  if (count <= 0) return { columns: 1, rows: 0, scale: 1, positions: [] };
  const width = visibleWidth * WIDTH_USE;
  const height = visibleHeight * HEIGHT_USE;

  // Prueba cada número de columnas y se queda con el que deja los dados más grandes.
  let best = { columns: 1, rows: count, scale: 0 };
  for (let columns = 1; columns <= count; columns += 1) {
    const rows = Math.ceil(count / columns);
    const scale = Math.min(1, width / (columns * DIE_SPACING), height / (rows * DIE_SPACING));
    // Con el mismo tamaño, mejor más columnas (menos filas se ve más ordenado).
    if (scale >= best.scale - 1e-9) best = { columns, rows, scale };
  }
  const scale = Math.max(MIN_SCALE, best.scale);
  const step = DIE_SPACING * scale;
  const positions = Array.from({ length: count }, (_, index) => {
    const column = index % best.columns;
    const row = Math.floor(index / best.columns);
    // La última fila, si está incompleta, se centra.
    const inRow = row === best.rows - 1 ? count - row * best.columns : best.columns;
    return {
      x: (column - (inRow - 1) / 2) * step,
      y: ((best.rows - 1) / 2 - row) * step + visibleHeight * 0.06, // un poco arriba del centro
    };
  });
  return { columns: best.columns, rows: best.rows, scale, positions };
}
