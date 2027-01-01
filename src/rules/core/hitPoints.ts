import type { Character } from "../../models/character";

type Combat = Character["combat"];

// Daño: se gasta primero de los PG temporales y nunca se baja de 0.
// A 0 PG: cada golpe es una salvación contra la muerte fallida (dos si es crítico) y deja de estar estable.
// Daño masivo: si lo que sobra después de llegar a 0 iguala o supera los PG máximos, muere al instante.
export function applyDamage(combat: Combat, amount: number, options: { critical?: boolean } = {}): Combat {
  if (amount <= 0) return combat;

  const wasDown = combat.hpCurrent === 0;
  const absorbed = Math.min(combat.hpTemp, amount);
  const remaining = amount - absorbed;
  const overflow = remaining - combat.hpCurrent; // lo que sobra al llegar a 0
  const massive = remaining > 0 && combat.hpMax > 0 && overflow >= combat.hpMax;

  let deathSaves = combat.deathSaves;
  if (massive) deathSaves = { successes: 0, failures: 3 };
  else if (wasDown && remaining > 0) {
    deathSaves = {
      successes: combat.deathSaves.successes >= 3 ? 0 : combat.deathSaves.successes, // ya no está estable
      failures: Math.min(3, combat.deathSaves.failures + (options.critical ? 2 : 1)),
    };
  }

  return {
    ...combat,
    hpTemp: combat.hpTemp - absorbed,
    hpCurrent: Math.max(0, combat.hpCurrent - remaining),
    deathSaves,
  };
}

export type DeathSaveOutcome = "revive" | "success" | "failure" | "doubleFailure";

export type DeathState = "alive" | "dying" | "stable" | "dead";

export function deathState(combat: Combat): DeathState {
  if (combat.hpCurrent > 0) return "alive";
  if (combat.deathSaves.failures >= 3) return "dead";
  if (combat.deathSaves.successes >= 3) return "stable";
  return "dying";
}

// Salvación contra la muerte (d20 sin modificadores): 10 o más, éxito; 1 natural, dos fallos;
// 20 natural, recupera 1 PG y despierta. Tres éxitos: estable. Tres fallos: muere.
export function rollDeathSave(
  combat: Combat,
  total: number,
  natural: number,
): { combat: Combat; outcome: DeathSaveOutcome } {
  if (natural === 20) {
    return {
      combat: {
        ...combat,
        hpCurrent: 1,
        deathSaves: { successes: 0, failures: 0 },
      },
      outcome: "revive",
    };
  }
  const { successes, failures } = combat.deathSaves;
  if (natural === 1) {
    return {
      combat: { ...combat, deathSaves: { successes, failures: Math.min(3, failures + 2) } },
      outcome: "doubleFailure",
    };
  }
  if (total >= 10) {
    return {
      combat: { ...combat, deathSaves: { successes: Math.min(3, successes + 1), failures } },
      outcome: "success",
    };
  }
  return { combat: { ...combat, deathSaves: { successes, failures: Math.min(3, failures + 1) } }, outcome: "failure" };
}

// Curación: nunca supera los PG máximos. Recuperar PG desde 0 reinicia las tiradas de muerte.
export function applyHealing(combat: Combat, amount: number): Combat {
  if (amount <= 0) return combat;

  const wasDown = combat.hpCurrent === 0;
  return {
    ...combat,
    hpCurrent: Math.min(combat.hpMax, combat.hpCurrent + amount),
    deathSaves: wasDown ? { successes: 0, failures: 0 } : combat.deathSaves,
  };
}

// Si los PG máximos bajan por debajo de los actuales, los actuales se ajustan.
export function setHpMax(combat: Combat, hpMax: number): Combat {
  return { ...combat, hpMax, hpCurrent: Math.min(combat.hpCurrent, hpMax) };
}

// Descanso largo: PG al máximo, sin temporales, tiradas de muerte reiniciadas
// y un nivel menos de agotamiento.
export function longRest(combat: Combat): Combat {
  return {
    ...combat,
    hpCurrent: combat.hpMax,
    hpTemp: 0,
    deathSaves: { successes: 0, failures: 0 },
    exhaustion: Math.max(0, combat.exhaustion - 1),
    raging: false, // la furia no dura un descanso largo
    sacredWeapon: false,
    bardicInspiration: null,
    wildShape: null,
  };
}
