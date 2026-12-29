import {
  BoxGeometry,
  BufferGeometry,
  DodecahedronGeometry,
  Float32BufferAttribute,
  IcosahedronGeometry,
  OctahedronGeometry,
  TetrahedronGeometry,
  Vector3,
} from "three";

// Formas de los dados y dónde va cada número. Cada cara tiene su centro, su normal (hacia afuera)
// y un "arriba" para orientar el número.

export interface DieFace {
  normal: Vector3;
  center: Vector3;
  up: Vector3;
  label: string;
  size: number; // tamaño aproximado de la cara (para el número)
}

export interface DieShape {
  sides: number;
  geometry: BufferGeometry;
  faces: DieFace[];
}

export const SUPPORTED_SIDES = [4, 6, 8, 10, 12, 20] as const;

// Agrupa los triángulos de una geometría por la dirección de su normal (las caras planas de varios triángulos).
function facesFromTriangles(geometry: BufferGeometry): { normal: Vector3; center: Vector3; points: Vector3[] }[] {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const position = flat.getAttribute("position");
  const groups: { normal: Vector3; points: Vector3[] }[] = [];
  for (let i = 0; i < position.count; i += 3) {
    const a = new Vector3().fromBufferAttribute(position, i);
    const b = new Vector3().fromBufferAttribute(position, i + 1);
    const c = new Vector3().fromBufferAttribute(position, i + 2);
    const normal = new Vector3()
      .subVectors(b, a)
      .cross(new Vector3().subVectors(c, a))
      .normalize();
    const group = groups.find((existing) => existing.normal.dot(normal) > 0.995);
    if (group) group.points.push(a, b, c);
    else groups.push({ normal, points: [a, b, c] });
  }
  return groups.map(({ normal, points }) => {
    // Centro: promedio de los vértices distintos de la cara.
    const unique: Vector3[] = [];
    for (const point of points) if (!unique.some((other) => other.distanceTo(point) < 1e-4)) unique.push(point);
    const center = unique.reduce((sum, point) => sum.add(point), new Vector3()).divideScalar(unique.length);
    return { normal, center, points: unique };
  });
}

function toFaces(
  groups: { normal: Vector3; center: Vector3; points: Vector3[] }[],
  labels: string[],
  scale = 1,
): DieFace[] {
  return groups.map((group, index) => {
    const farthest = group.points.reduce((best, point) =>
      point.distanceTo(group.center) > best.distanceTo(group.center) ? point : best,
    );
    const up = new Vector3().subVectors(farthest, group.center);
    up.sub(group.normal.clone().multiplyScalar(up.dot(group.normal))).normalize();
    const size = Math.min(...group.points.map((point) => point.distanceTo(group.center))) * scale;
    return { normal: group.normal, center: group.center, up, label: labels[index] ?? "", size };
  });
}

// Dado de 10 caras (trapezoedro pentagonal): dos "sombreros" de cinco cometas cada uno.
function d10Geometry(radius: number): BufferGeometry {
  const height = radius;
  const offset = radius * 0.105;
  const top = new Vector3(0, height, 0);
  const bottom = new Vector3(0, -height, 0);
  const ring = Array.from({ length: 10 }, (_, k) => {
    const angle = (k * Math.PI) / 5;
    return new Vector3(Math.cos(angle) * radius, k % 2 === 0 ? offset : -offset, Math.sin(angle) * radius);
  });
  const triangles: Vector3[] = [];
  const kite = (apex: Vector3, a: Vector3, far: Vector3, b: Vector3) => triangles.push(apex, a, far, apex, far, b);
  for (let i = 0; i < 5; i += 1) {
    const up = (n: number) => ring[(n + 10) % 10];
    kite(top, up(2 * i + 2), up(2 * i + 1), up(2 * i)); // cara de arriba (orden para que la normal salga)
    kite(bottom, up(2 * i + 1), up(2 * i + 2), up(2 * i + 3)); // cara de abajo
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(triangles.flatMap((point) => point.toArray()), 3));
  geometry.computeVertexNormals();
  return geometry;
}

// Etiquetas: números del 1 al n. El d10 de decenas (para d100) usa 00, 10, … 90.
export function dieLabels(sides: number, tens = false): string[] {
  if (tens) return Array.from({ length: 10 }, (_, k) => (k === 0 ? "00" : String(k * 10)));
  return Array.from({ length: sides }, (_, k) => String(k + 1));
}

export function buildDie(sides: number, tens = false): DieShape {
  const labels = dieLabels(sides, tens);
  switch (sides) {
    case 4: {
      const geometry = new TetrahedronGeometry(1.1);
      return { sides, geometry, faces: toFaces(facesFromTriangles(geometry), labels, 0.9) };
    }
    case 6: {
      const geometry = new BoxGeometry(1.25, 1.25, 1.25);
      // Caras opuestas suman 7: el orden de BoxGeometry es +x, -x, +y, -y, +z, -z.
      const groups = facesFromTriangles(geometry);
      const order = ["1", "6", "2", "5", "3", "4"];
      return { sides, geometry, faces: toFaces(groups, order, 0.8) };
    }
    case 8: {
      const geometry = new OctahedronGeometry(1.1);
      return { sides, geometry, faces: toFaces(facesFromTriangles(geometry), labels, 0.9) };
    }
    case 10: {
      const geometry = d10Geometry(1);
      return { sides, geometry, faces: toFaces(facesFromTriangles(geometry), labels, 0.75) };
    }
    case 12: {
      const geometry = new DodecahedronGeometry(1.05);
      return { sides, geometry, faces: toFaces(facesFromTriangles(geometry), labels, 0.75) };
    }
    case 20: {
      const geometry = new IcosahedronGeometry(1.1);
      return { sides, geometry, faces: toFaces(facesFromTriangles(geometry), labels, 0.95) };
    }
    default:
      throw new Error(`No hay dado 3D de ${sides} caras.`);
  }
}

export interface DieToShow {
  sides: number;
  label: string; // cara que debe quedar arriba
  tens: boolean; // d10 de decenas del d100
  dimmed: boolean; // dado descartado (ventaja/desventaja)
}

// Hasta 20 dados en 3D: se encogen para caber en la pantalla (diceLayout.ts); el resto solo sale en la bandeja.
export const MAX_DICE_3D = 20;

// Qué dados se dibujan para una tirada (los d100 se muestran como dos d10).
export function diceForResult(terms: { sides: number; rolls: number[]; kept: number[] }[]): DieToShow[] {
  const dice: DieToShow[] = [];
  for (const term of terms) {
    const kept = [...term.kept];
    for (const value of term.rolls) {
      const keptIndex = kept.indexOf(value);
      const dimmed = keptIndex === -1;
      if (!dimmed) kept.splice(keptIndex, 1);
      if (term.sides === 100) {
        const tens = Math.floor((value % 100) / 10);
        const units = value % 10;
        dice.push({ sides: 10, label: tens === 0 ? "00" : String(tens * 10), tens: true, dimmed });
        dice.push({ sides: 10, label: units === 0 ? "10" : String(units), tens: false, dimmed });
      } else if ((SUPPORTED_SIDES as readonly number[]).includes(term.sides)) {
        dice.push({ sides: term.sides, label: String(value), tens: false, dimmed });
      }
    }
  }
  return dice.slice(0, MAX_DICE_3D);
}
