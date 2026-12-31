import { useState } from "react";
import { applyPendingDamage, dismissPending, useAttackTarget } from "./attackTarget";

// En la bandeja de dados, debajo de la tirada: si tu ataque impactó y, después del daño, el botón para aplicarlo.
export default function AttackOutcomeNote({ rollId, attackerName }: { rollId: string; attackerName: string }) {
  const target = useAttackTarget();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const { last, pending, applied } = target;
  if (applied?.rollId === rollId) return <p className="attack-outcome is-hit">{applied.text} Tu DM lleva sus PG.</p>;

  if (pending?.rollId === rollId) {
    return (
      <div className="attack-outcome is-hit">
        {pending.critical && !pending.criticalRoll && (
          <p className="hint">Tu ataque fue crítico: para el doble de dados usa el botón 💥 Crítico del arma.</p>
        )}
        <div className="attack-outcome-actions">
          <button
            type="button"
            className="button small button-primary"
            disabled={busy}
            onClick={() => {
              setBusy(true);
              setError("");
              applyPendingDamage(attackerName)
                .catch((applyError: unknown) =>
                  setError(applyError instanceof Error ? applyError.message : "No se pudo aplicar el daño."),
                )
                .finally(() => setBusy(false));
            }}
          >
            Aplicar {pending.amount} de daño a {pending.targetName}
          </button>
          <button type="button" className="button small" disabled={busy} onClick={dismissPending}>
            No aplicar
          </button>
        </div>
        {error && <p className="field-error">{error}</p>}
      </div>
    );
  }

  if (last?.rollId !== rollId) return null;
  const name = last.targetName;
  switch (last.outcome) {
    case "critical":
      return (
        <p className="attack-outcome is-critical">
          💥 ¡Crítico contra {name}! Tira el daño con el botón 💥 Crítico (doble de dados).
        </p>
      );
    case "hit":
      return <p className="attack-outcome is-hit">¡Impactas a {name}! Ahora tira el daño.</p>;
    case "miss":
      return <p className="attack-outcome is-miss">Fallas: no le das a {name}.</p>;
    case "fumble":
      return <p className="attack-outcome is-miss">Pifia (1 natural): fallas contra {name}.</p>;
    default:
      return (
        <p className="attack-outcome">
          {target.showHits
            ? `${name} no viene del bestiario: pregúntale a tu DM si impactas.`
            : `Tu DM te dice si le das a ${name}.`}{" "}
          Si sí, tira el daño y aplícalo aquí.
        </p>
      );
  }
}
