import { useEffect, useRef } from "react";
import { useDice } from "../dice/diceStore";
import { diceForResult } from "./diceGeometry";
import { playRoll } from "./diceScene";

// Capa transparente sobre toda la app donde ruedan los dados de tus tiradas.
// Se carga aparte (con three.js) solo si los dados 3D están encendidos.
export default function Dice3DOverlay() {
  const dice = useDice();
  const container = useRef<HTMLDivElement>(null);
  const lastId = useRef<string | null>(dice.current?.id ?? null); // no repetir la última tirada al abrir
  const cancel = useRef<(() => void) | null>(null);

  const current = dice.current;
  useEffect(() => {
    if (!current || current.id === lastId.current || !current.mine || !container.current) return;
    lastId.current = current.id;
    const toShow = diceForResult(current.result.terms);
    if (toShow.length === 0) return;
    cancel.current?.(); // una tirada nueva reemplaza a la que seguía rodando
    cancel.current = playRoll(container.current, toShow, () => {
      cancel.current = null;
    });
  }, [current]);

  useEffect(() => () => cancel.current?.(), []);

  return <div ref={container} className="dice3d-overlay" aria-hidden="true" />;
}
