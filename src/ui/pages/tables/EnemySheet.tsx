import { SRD_MONSTERS } from "../../../content/srd/monsters";
import MonsterCard, { type MonsterRollTarget } from "../../components/MonsterCard";

// Ficha de un enemigo del bestiario dentro de la iniciativa.
// Va en su propio archivo para cargarse aparte (el bestiario pesa ~0,5 MB).
export default function EnemySheet({
  monsterId,
  displayName,
  rollTarget,
}: {
  monsterId: string;
  displayName: string;
  rollTarget: MonsterRollTarget;
}) {
  const monster = SRD_MONSTERS.find((entry) => entry.id === monsterId);
  if (!monster) return <p className="muted">No encontré a este monstruo en el bestiario.</p>;
  return <MonsterCard monster={monster} displayName={displayName} rollTarget={rollTarget} />;
}
