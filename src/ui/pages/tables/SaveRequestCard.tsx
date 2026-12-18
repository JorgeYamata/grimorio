import { useState } from "react";
import { setEnemyHp } from "../../../cloud/initiativeApi";
import { cancelSaveRequest, resolveSaveRequest } from "../../../cloud/savesApi";
import { formatModifier, monsterSaveBonus, SRD_MONSTERS } from "../../../content/srd/monsters";
import { applyHpChange, type EnemyHp, type InitiativeEntry } from "../../../models/initiative";
import { damageAfterSave, damagePhrase, savePassed, type SaveRequest, type SaveResult } from "../../../models/saves";
import { roll } from "../../dice/diceStore";
import { abilityLabels } from "../../labels";

interface SaveRequestCardProps {
  request: SaveRequest;
  entries: InitiativeEntry[];
  hp: Map<string, EnemyHp>;
  table: { id: string; name: string };
  secret: boolean; // tiradas ocultas o a la vista
  onResolved: (lines: string[]) => void;
}

// Un jugador lanzó un hechizo con salvación: el DM la tira por cada criatura con su bonificador.
// Va en su propio archivo para cargarse aparte (usa el bestiario, ~0,5 MB).
export default function SaveRequestCard({ request, entries, hp, table, secret, onResolved }: SaveRequestCardProps) {
  const ability = abilityLabels[request.ability];
  const targets = request.targets.map((target) => {
    const entry = entries.find((item) => item.id === target.entry_id);
    const monster = entry?.monster_id ? SRD_MONSTERS.find((item) => item.id === entry.monster_id) : undefined;
    return { ...target, present: Boolean(entry), bonus: monster ? monsterSaveBonus(monster, request.ability) : 0 };
  });
  const [bonuses, setBonuses] = useState(() => targets.map((target) => String(target.bonus)));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleRoll() {
    setBusy(true);
    setError("");
    try {
      const results: SaveResult[] = [];
      const lines: string[] = [];
      for (const [index, target] of targets.entries()) {
        if (!target.present) continue;
        const bonus = Number.parseInt(bonuses[index], 10) || 0;
        const shown = await roll({
          formula: `1d20${formatModifier(bonus)}`,
          label: `Salvación de ${ability.short} (${request.spell_name})`,
          characterName: target.name,
          table,
          secret,
          online: true,
        });
        if (!shown) throw new Error("No se pudo tirar la salvación.");
        const total = shown.result.total;
        const passed = savePassed(total, request.dc);
        results.push({ name: target.name, total, passed });

        const damage = damageAfterSave(request.amount, request.half_on_save, passed);
        const current = hp.get(target.entry_id);
        let hpText = "";
        if (current && damage > 0) {
          const next = applyHpChange(current, damage);
          await setEnemyHp(table.id, target.entry_id, next);
          hpText = ` · PG ${current.current} → ${next.current}${next.current === 0 ? " ¡Derrotado!" : ""}`;
        }
        const damageText = request.amount ? ` → ${damage} de daño` : "";
        lines.push(`${target.name}: ${total} ${passed ? "✓ superó" : "✗ falló"}${damageText}${hpText}`);
      }
      await resolveSaveRequest(request.id, results);
      onResolved([`${request.caster_name} · ${request.spell_name} (${ability.short} CD ${request.dc})`, ...lines]);
    } catch (rollError) {
      setError(rollError instanceof Error ? rollError.message : "Algo salió mal.");
      setBusy(false);
    }
  }

  async function handleDiscard() {
    setBusy(true);
    try {
      await cancelSaveRequest(request.id);
    } catch (discardError) {
      setError(discardError instanceof Error ? discardError.message : "No se pudo descartar.");
      setBusy(false);
    }
  }

  return (
    <div className="save-request">
      <p>
        <strong>{request.caster_name}</strong> lanzó <strong>{request.spell_name}</strong>: salvación de {ability.long}{" "}
        CD {request.dc}
        {request.amount && (
          <>
            {" "}
            · {request.amount} de {damagePhrase(request.damage_type)}
            {request.half_on_save ? " (mitad si la supera)" : " (nada si la supera)"}
          </>
        )}
      </p>
      <ul className="save-request-targets">
        {targets.map((target, index) => (
          <li key={target.entry_id}>
            <span>{target.name}</span>
            {target.present ? (
              <label className="save-bonus">
                <span className="muted">Bonif.</span>
                <input
                  type="number"
                  inputMode="numeric"
                  aria-label={`Bonificador de salvación de ${target.name}`}
                  value={bonuses[index]}
                  onChange={(event) =>
                    setBonuses(bonuses.map((value, position) => (position === index ? event.target.value : value)))
                  }
                />
              </label>
            ) : (
              <span className="muted">ya no está en el combate</span>
            )}
          </li>
        ))}
      </ul>
      <div className="form-actions">
        <button type="button" className="button button-primary" disabled={busy} onClick={() => void handleRoll()}>
          Tirar salvaciones
        </button>
        <button type="button" className="button" disabled={busy} onClick={() => void handleDiscard()}>
          Descartar
        </button>
      </div>
      {error && <p className="field-error">{error}</p>}
    </div>
  );
}
