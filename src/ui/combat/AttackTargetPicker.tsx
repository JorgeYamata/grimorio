import { selectTarget, useAttackTarget } from "./attackTarget";

// "¿A quién atacas?": elige la criatura y la app te dice si tus ataques impactan (sin mostrarte su CA).
export default function AttackTargetPicker({ characterId }: { characterId: string }) {
  const target = useAttackTarget();
  if (target.characterId !== characterId || target.options.length === 0) return null;
  return (
    <label className="field attack-target">
      <span>¿A quién atacas?</span>
      <select value={target.targetId ?? ""} onChange={(event) => selectTarget(event.target.value || null)}>
        <option value="">Elige una criatura</option>
        {target.options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.name}
          </option>
        ))}
      </select>
      <span className="hint">
        {target.targetId
          ? "Al tirar un ataque, la app te dice si impacta. Si impacta, tira el daño y aplícalo desde los dados."
          : "Elígela antes de tirar tu ataque para saber si impacta."}
      </span>
    </label>
  );
}
