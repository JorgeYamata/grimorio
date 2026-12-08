import type { ReactNode } from "react";
import { useCloudState } from "../../cloud/cloudSync";
import type { Character } from "../../models/character";
import { d20Formula } from "../../rules/dice";
import { formatModifier } from "../labels";
import { useOnlineStatus } from "../pwa/connection";
import { roll } from "./diceStore";

interface RollButtonProps {
  label: string; // "Percepción", "Salvación de Fuerza"…
  bonus: number;
  character: Character;
  className?: string;
  children?: ReactNode; // contenido propio del botón (por defecto: 🎲 +X)
}

// Botón de la hoja: tira 1d20 + bonificador. Si el personaje está en una mesa, la tirada se comparte.
export default function RollButton({ label, bonus, character, className = "", children }: RollButtonProps) {
  const cloud = useCloudState();
  const online = useOnlineStatus() && cloud.userId !== null;

  return (
    <button
      type="button"
      className={`roll-button ${className}`}
      title={`Tirar ${label}: ${d20Formula(bonus)}`}
      aria-label={`Tirar ${label} (${formatModifier(bonus)})`}
      onClick={() => void roll({ formula: d20Formula(bonus), label, character, online })}
    >
      {children ?? (
        <>
          <span aria-hidden="true">🎲</span> {formatModifier(bonus)}
        </>
      )}
    </button>
  );
}
