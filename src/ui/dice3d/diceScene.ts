import {
  AmbientLight,
  CanvasTexture,
  DirectionalLight,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
  type Material,
  type Texture,
} from "three";
import { buildDie, type DieToShow } from "./diceGeometry";

// Escena de dados 3D: ruedan desde un lado y se detienen mostrando el resultado que ya se calculó.
// La animación no decide nada: el número final viene de la tirada (local o del servidor).

const BODY_COLOR = 0x3b2350; // morado oscuro
const TENS_COLOR = 0x5a2330; // el d10 de decenas, rojizo para distinguirlo
const TEXT_COLOR = "#e8c46a"; // dorado
const ROLL_MS = 1300;
const STAGGER_MS = 70;
const HOLD_MS = 1100;
const FADE_MS = 350;
const Z = new Vector3(0, 0, 1);

const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

function labelTexture(label: string, underline: boolean): Texture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext("2d")!;
  context.fillStyle = TEXT_COLOR;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = `bold ${label.length > 1 ? 58 : 76}px Georgia, serif`;
  context.fillText(label, 64, 66);
  if (underline) context.fillRect(40, 104, 48, 7); // distingue 6 de 9
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

interface AnimatedDie {
  group: Group;
  from: Vector3;
  to: Vector3;
  finalQuaternion: Quaternion;
  spinAxis: Vector3;
  spinAngle: number;
  delay: number;
}

// Reproduce una tirada en el contenedor. Devuelve una función para cancelarla.
export function playRoll(container: HTMLElement, dice: DieToShow[], onDone: () => void): () => void {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ alpha: true, antialias: true });
  } catch {
    onDone(); // sin WebGL (teléfono muy viejo): se ve solo el resultado de la bandeja
    return () => {};
  }

  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  renderer.outputColorSpace = SRGBColorSpace;
  container.appendChild(renderer.domElement);

  const scene = new Scene();
  const camera = new PerspectiveCamera(35, width / height, 0.1, 100);
  camera.position.set(0, 0, 18);
  camera.lookAt(0, 0, 0);
  scene.add(new AmbientLight(0xffffff, 1.1));
  const light = new DirectionalLight(0xffffff, 2.2);
  light.position.set(4, 6, 10);
  scene.add(light);

  // Tamaño visible en el plano de los dados, para acomodarlos en filas.
  const visibleHeight = 2 * camera.position.z * Math.tan((camera.fov * Math.PI) / 360);
  const visibleWidth = visibleHeight * camera.aspect;
  const spacing = 2.7;
  const columns = Math.max(1, Math.min(dice.length, Math.floor((visibleWidth - 1) / spacing)));
  const rows = Math.ceil(dice.length / columns);

  const disposables: { dispose: () => void }[] = [];
  const animated: AnimatedDie[] = dice.map((die, index) => {
    const shape = buildDie(die.sides, die.tens);
    disposables.push(shape.geometry);
    const group = new Group();

    const body = new MeshStandardMaterial({
      color: die.tens ? TENS_COLOR : BODY_COLOR,
      roughness: 0.4,
      metalness: 0.25,
      flatShading: true,
      transparent: die.dimmed,
      opacity: die.dimmed ? 0.35 : 1,
    });
    disposables.push(body);
    group.add(new Mesh(shape.geometry, body));

    for (const face of shape.faces) {
      const texture = labelTexture(face.label, die.sides >= 8 && (face.label === "6" || face.label === "9"));
      const material = new MeshBasicMaterial({
        map: texture,
        transparent: true,
        opacity: die.dimmed ? 0.4 : 1,
        depthWrite: false,
      });
      const plane = new PlaneGeometry(face.size * 1.5, face.size * 1.5);
      disposables.push(texture, material, plane);
      const label = new Mesh(plane, material);
      const right = face.up.clone().cross(face.normal).normalize();
      label.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(right, face.up, face.normal));
      label.position.copy(face.center).addScaledVector(face.normal, 0.012);
      group.add(label);
    }

    // Orientación final: la cara del resultado mira a la cámara, con el número casi derecho.
    const face = shape.faces.find((candidate) => candidate.label === die.label) ?? shape.faces[0];
    const toCamera = new Quaternion().setFromUnitVectors(face.normal, Z);
    const up = face.up.clone().applyQuaternion(toCamera);
    const twist = Math.atan2(up.x, up.y) + (Math.random() - 0.5) * 0.5;
    const finalQuaternion = new Quaternion().setFromAxisAngle(Z, twist).multiply(toCamera);

    const column = index % columns;
    const row = Math.floor(index / columns);
    const to = new Vector3((column - (columns - 1) / 2) * spacing, ((rows - 1) / 2 - row) * spacing - 0.5, 0);
    const side = Math.random() < 0.5 ? -1 : 1;
    const from = new Vector3(side * (visibleWidth / 2 + 2), to.y + (Math.random() - 0.5) * 4, 2);

    scene.add(group);
    return {
      group,
      from,
      to,
      finalQuaternion,
      spinAxis: new Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(),
      spinAngle: Math.PI * 2 * (2.5 + Math.random() * 2),
      delay: index * STAGGER_MS,
    };
  });

  const spin = new Quaternion();
  const start = performance.now();
  const rollEnd = ROLL_MS + STAGGER_MS * Math.max(0, dice.length - 1);
  let frame = 0;
  let finished = false;
  let fadeTimer = 0;

  function cleanup() {
    cancelAnimationFrame(frame);
    window.clearTimeout(fadeTimer);
    disposables.forEach((item) => item.dispose());
    scene.traverse((object) => {
      const material = (object as Mesh).material as Material | undefined;
      material?.dispose?.();
    });
    renderer.dispose();
    renderer.domElement.remove();
  }

  function tick(now: number) {
    const elapsed = now - start;
    for (const die of animated) {
      const t = Math.min(1, Math.max(0, (elapsed - die.delay) / ROLL_MS));
      const eased = easeOut(t);
      die.group.position.lerpVectors(die.from, die.to, eased);
      die.group.position.z += Math.abs(Math.sin(t * Math.PI * 3)) * (1 - t) * 1.6; // rebotes
      spin.setFromAxisAngle(die.spinAxis, die.spinAngle * (1 - eased));
      die.group.quaternion.copy(spin).multiply(die.finalQuaternion);
    }
    renderer.render(scene, camera);

    if (elapsed < rollEnd) {
      frame = requestAnimationFrame(tick);
    } else if (!finished) {
      finished = true;
      fadeTimer = window.setTimeout(() => {
        renderer.domElement.style.transition = `opacity ${FADE_MS}ms`;
        renderer.domElement.style.opacity = "0";
        fadeTimer = window.setTimeout(() => {
          cleanup();
          onDone();
        }, FADE_MS);
      }, HOLD_MS);
    }
  }
  frame = requestAnimationFrame(tick);

  return cleanup;
}
