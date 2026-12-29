import { useCloudState } from "../../cloud/cloudSync";
import { updateCharacter } from "../../db/characterRepository";
import type { Character } from "../../models/character";
import { roll } from "../dice/diceStore";
import { useOnlineStatus } from "../pwa/connection";

const DICE = ["1d6", "1d8", "1d10", "1d12"];

// Inspiración bárdica que te dio un bardo: anotas el dado y, cuando la usas, se tira y se gasta.
export default function BardicInspirationControl({ character }: { character: Character }) {
  const cloud = useCloudState();
  const online = useOnlineStatus() && cloud.userId !== null;
  const die = character.combat.bardicInspiration;
  const setDie = (value: string | null) =>
    void updateCharacter(character.id, { combat: { ...character.combat, bardicInspiration: value } });

  if (!die) {
    return (
      <select
        className="small-select"
        value=""
        aria-label="Inspiración bárdica recibida"
        onChange={(event) => event.target.value && setDie(event.target.value)}
      >
        <option value="">Ninguna</option>
        {DICE.map((option) => (
          <option key={option} value={option}>
            Me dieron un {option.replace("1d", "d")}
          </option>
        ))}
      </select>
    );
  }
  return (
    <span className="stat-list-control">
      <button
        type="button"
        className="roll-button"
        title="Súmalo a una prueba, un ataque o una salvación (o al daño o la CA, según tu bardo)"
        onClick={() => {
          setDie(null);
          void roll({ formula: die, label: "Inspiración bárdica (súmala a tu tirada)", character, online });
        }}
      >
        🎵 Usar {die.replace("1d", "d")}
      </button>
      <button
        type="button"
        className="button small"
        aria-label="Quitar la inspiración bárdica sin usarla"
        onClick={() => setDie(null)}
      >
        ✕
      </button>
    </span>
  );
}
