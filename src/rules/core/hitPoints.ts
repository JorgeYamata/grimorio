import type { Character } from "../../models/character";

type Combat = Character["combat"];

// Daño: se gasta primero de los PG temporales y nunca se baja de 0.
// Recibir daño estando a 0 PG cuenta como una tirada de salvación contra muerte fallida.
export function applyDamage(combat: Combat, amount: number): Combat {
  if (amount <= 0) return combat;

  const wasDown = combat.hpCurrent === 0;
  const absorbed = Math.min(combat.hpTemp, amount);
  const remaining = amount - absorbed;

  return {
    ...combat,
    hpTemp: combat.hpTemp - absorbed,
    hpCurrent: Math.max(0, combat.hpCurrent - remaining),
    deathSaves:
      wasDown && remaining > 0
        ? { ...combat.deathSaves, failures: Math.min(3, combat.deathSaves.failures + 1) }
        : combat.deathSaves,
  };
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
