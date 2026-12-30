// Plan de la cuenta: gratis o Pro (fase 7). Por ahora todos usan Pro mientras desarrollamos;
// cuando exista el cobro, `currentPlan` leerá la suscripción real y nada más cambia.
// Cada función que dependa del plan pregunta aquí, así queda marcado desde el principio qué es Pro.

export type Plan = "free" | "pro";

export interface PlanLimits {
  mapsPerTable: number;
  mapImageMaxSide: number; // píxeles del lado más largo al subir un mapa
}

export const PLAN_LIMITS: Record<Plan, PlanLimits> = {
  free: { mapsPerTable: 5, mapImageMaxSide: 2048 },
  pro: { mapsPerTable: 30, mapImageMaxSide: 3072 },
};

// Funciones Pro (se irán agregando con cada fase).
export const PRO_FEATURES = {
  mapDynamicVision: "Visión automática con muros y luces",
  mapAnimated: "Mapas animados",
  mapsExtra: "Más mapas por mesa e imágenes más grandes",
} as const;
export type ProFeature = keyof typeof PRO_FEATURES;

// TODO(fase 7): leer la suscripción del usuario (o del DM de la mesa, que beneficia a toda su mesa).
export function currentPlan(): Plan {
  return "pro";
}

export function isPro(plan: Plan = currentPlan()): boolean {
  return plan === "pro";
}

export function limitsFor(plan: Plan = currentPlan()): PlanLimits {
  return PLAN_LIMITS[plan];
}

export function canUse(_feature: ProFeature, plan: Plan = currentPlan()): boolean {
  return isPro(plan);
}
