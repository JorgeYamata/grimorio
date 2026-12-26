import { findProgression } from "../../content/srd/classFeatures";
import type { SubclassDraft } from "../../db/subclassRepository";
import type { Edition } from "../../models/character";
import { customSubclassSchema, type CustomSubclassFeature } from "../../models/subclass";

// Niveles en que la clase gana rasgos de subclase (de la progresión del SRD).
export function subclassLevels(classId: string, edition: Edition): number[] {
  return (findProgression(classId, edition)?.features ?? [])
    .filter((feature) => feature.subclass)
    .map((feature) => feature.level);
}

export const emptyFeature = (level: number): CustomSubclassFeature => ({
  level,
  name: "",
  description: "",
  effects: [],
});

// "Rasgo 2 (Aura de ejemplo), efecto 1: los dados se escriben como 1d6"
export function draftErrors(draft: SubclassDraft): string[] {
  const result = customSubclassSchema.safeParse({ ...draft, id: "borrador", updatedAt: "" });
  if (result.success) return [];
  return result.error.issues.map((issue) => {
    const [first, featureIndex, second, effectIndex] = issue.path;
    if (first === "features" && typeof featureIndex === "number") {
      const feature = draft.features[featureIndex];
      const label = `Rasgo ${featureIndex + 1}${feature?.name ? ` (${feature.name})` : ""}`;
      if (second === "effects" && typeof effectIndex === "number")
        return `${label}, efecto ${effectIndex + 1}: ${issue.message}`;
      return `${label}: ${issue.message}`;
    }
    if (first === "name") return "Falta el nombre de la subclase.";
    return issue.message;
  });
}
