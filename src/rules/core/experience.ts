// Experiencia necesaria para cada nivel (igual en 2014 y 2024).
// Posición 0 = nivel 1 … posición 19 = nivel 20.
export const XP_THRESHOLDS = [
  0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000, 85000, 100000, 120000, 140000, 165000, 195000,
  225000, 265000, 305000, 355000,
];

export interface XpProgress {
  levelFromXp: number; // nivel que corresponde a esta experiencia
  currentThreshold: number; // XP en que empezó ese nivel
  nextThreshold: number | null; // XP del siguiente nivel (null en nivel 20)
  xpToNext: number | null;
  progress: number; // de 0 a 1, para la barra
}

export function levelForXp(xp: number): number {
  let level = 1;
  XP_THRESHOLDS.forEach((threshold, index) => {
    if (xp >= threshold) level = index + 1;
  });
  return level;
}

export function xpProgress(xp: number): XpProgress {
  const levelFromXp = levelForXp(xp);
  const currentThreshold = XP_THRESHOLDS[levelFromXp - 1];
  const nextThreshold = levelFromXp < 20 ? XP_THRESHOLDS[levelFromXp] : null;

  return {
    levelFromXp,
    currentThreshold,
    nextThreshold,
    xpToNext: nextThreshold === null ? null : nextThreshold - xp,
    progress: nextThreshold === null ? 1 : (xp - currentThreshold) / (nextThreshold - currentThreshold),
  };
}
