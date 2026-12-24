import { z } from "zod";

// Dificultad de un encuentro según el nivel de los personajes y la XP de las criaturas.
// 2014: umbrales por personaje (fácil/medio/difícil/mortal) y la XP se multiplica según cuántas criaturas hay.
// 2024: presupuesto por personaje (baja/moderada/alta), sin multiplicador.

export type Difficulty = "trivial" | "easy" | "medium" | "hard" | "deadly";

// Nivel 1 a 20: [fácil, medio, difícil, mortal]
const THRESHOLDS_2014: [number, number, number, number][] = [
  [25, 50, 75, 100],
  [50, 100, 150, 200],
  [75, 150, 225, 400],
  [125, 250, 375, 500],
  [250, 500, 750, 1100],
  [300, 600, 900, 1400],
  [350, 750, 1100, 1700],
  [450, 900, 1400, 2100],
  [550, 1100, 1600, 2400],
  [600, 1200, 1900, 2800],
  [800, 1600, 2400, 3600],
  [1000, 2000, 3000, 4500],
  [1100, 2200, 3400, 5100],
  [1250, 2500, 3800, 5700],
  [1400, 2800, 4300, 6400],
  [1600, 3200, 4800, 7200],
  [2000, 3900, 5900, 8800],
  [2100, 4200, 6300, 9500],
  [2400, 4900, 7300, 10900],
  [2800, 5700, 8500, 12700],
];

// Nivel 1 a 20: [baja, moderada, alta]
const BUDGET_2024: [number, number, number][] = [
  [50, 75, 100],
  [100, 150, 200],
  [150, 225, 400],
  [250, 375, 500],
  [500, 750, 1100],
  [600, 1000, 1400],
  [750, 1300, 1700],
  [1000, 1700, 2100],
  [1300, 2000, 2600],
  [1600, 2300, 3100],
  [1900, 2900, 4100],
  [2200, 3700, 4700],
  [2600, 4200, 5400],
  [2900, 4900, 6200],
  [3300, 5400, 7800],
  [3800, 6100, 9800],
  [4500, 7200, 11700],
  [5000, 8700, 14200],
  [5500, 10700, 17200],
  [6400, 13200, 22000],
];

const clampLevel = (level: number) => Math.min(20, Math.max(1, Math.round(level) || 1));

// 2014: más criaturas pelean mejor que una sola de la misma XP.
export function groupMultiplier(count: number): number {
  if (count <= 1) return 1;
  if (count === 2) return 1.5;
  if (count <= 6) return 2;
  if (count <= 10) return 2.5;
  if (count <= 14) return 3;
  return 4;
}

export interface EncounterRating {
  difficulty: Difficulty;
  xp: number; // XP que cuenta (2014: ya multiplicada)
  thresholds: { label: string; xp: number }[]; // para mostrar las metas
}

export function rateEncounter(levels: number[], monsterXp: number[], edition: "2014" | "2024"): EncounterRating | null {
  if (levels.length === 0 || monsterXp.length === 0) return null;
  const base = monsterXp.reduce((sum, xp) => sum + xp, 0);
  if (edition === "2024") {
    const [low, moderate, high] = levels
      .map((level) => BUDGET_2024[clampLevel(level) - 1])
      .reduce((acc, row) => [acc[0] + row[0], acc[1] + row[1], acc[2] + row[2]], [0, 0, 0]);
    const difficulty: Difficulty =
      base > high ? "deadly" : base > moderate ? "hard" : base > low ? "medium" : base >= low / 2 ? "easy" : "trivial";
    return {
      difficulty,
      xp: base,
      thresholds: [
        { label: "Baja", xp: low },
        { label: "Moderada", xp: moderate },
        { label: "Alta", xp: high },
      ],
    };
  }
  const [easy, medium, hard, deadly] = levels
    .map((level) => THRESHOLDS_2014[clampLevel(level) - 1])
    .reduce((acc, row) => acc.map((value, index) => value + row[index]) as typeof acc, [0, 0, 0, 0]);
  const xp = Math.round(base * groupMultiplier(monsterXp.length));
  const difficulty: Difficulty =
    xp >= deadly ? "deadly" : xp >= hard ? "hard" : xp >= medium ? "medium" : xp >= easy ? "easy" : "trivial";
  return {
    difficulty,
    xp,
    thresholds: [
      { label: "Fácil", xp: easy },
      { label: "Media", xp: medium },
      { label: "Difícil", xp: hard },
      { label: "Mortal", xp: deadly },
    ],
  };
}

export const difficultyLabels: Record<"2014" | "2024", Record<Difficulty, string>> = {
  "2014": { trivial: "Muy fácil", easy: "Fácil", medium: "Media", hard: "Difícil", deadly: "Mortal" },
  "2024": { trivial: "Muy fácil", easy: "Baja", medium: "Moderada", hard: "Alta", deadly: "Más que alta" },
};

// ---------- Encuentros preparados (requiere supabase/encuentros.sql) ----------

export const encounterMonsterSchema = z.object({
  monster_id: z.string(),
  count: z.number().int().min(1).max(20),
});

export const encounterSchema = z.object({
  id: z.string(),
  table_id: z.string(),
  name: z.string(),
  monsters: z.array(encounterMonsterSchema),
  notes: z.string(),
  last_run_at: z.string().nullable(),
  created_at: z.string(),
});

export type EncounterMonster = z.infer<typeof encounterMonsterSchema>;
export type Encounter = z.infer<typeof encounterSchema>;

// Suma una criatura al borrador (si ya estaba, aumenta la cantidad).
export function addToEncounter(monsters: EncounterMonster[], monsterId: string, count: number): EncounterMonster[] {
  const found = monsters.find((entry) => entry.monster_id === monsterId);
  if (!found) return [...monsters, { monster_id: monsterId, count: Math.min(20, count) }];
  return monsters.map((entry) =>
    entry.monster_id === monsterId ? { ...entry, count: Math.min(20, entry.count + count) } : entry,
  );
}

// Los ids repetidos según su cantidad (para calcular la dificultad).
export function expandEncounter(monsters: EncounterMonster[]): string[] {
  return monsters.flatMap((entry) => Array<string>(entry.count).fill(entry.monster_id));
}
