import type { Character } from "../../models/character";

interface PortraitProps {
  character: Pick<Character, "name" | "portrait">;
  size?: "small" | "medium" | "large";
}

// Retrato en marco circular dorado; sin imagen, muestra la inicial del nombre.
export default function Portrait({ character, size = "medium" }: PortraitProps) {
  const initial = character.name.trim().charAt(0).toUpperCase() || "?";
  return (
    <span className={`portrait portrait-${size}`} aria-hidden="true">
      {character.portrait ? <img src={character.portrait} alt="" /> : <span className="portrait-initial">{initial}</span>}
    </span>
  );
}
