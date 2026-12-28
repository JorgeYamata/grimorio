import type { SubclassEffect, SubclassEffectKind } from "../../models/subclass";
import { abilityLabels, damageTypeLabels, formatModifier, skillLabels } from "../labels";

// Las opciones de "¿Qué hace este rasgo?", en el orden en que salen en la lista.
export const effectKindLabels: Record<SubclassEffectKind, string> = {
  skill: "Competencia en una habilidad",
  save: "Competencia en una tirada de salvación",
  proficiency: "Competencia en armaduras, armas, herramientas o idiomas",
  bonus: "Bono a CA, ataque, daño, salvaciones, iniciativa o velocidad",
  advantage: "Ventaja o desventaja en un tipo de tirada",
  extraDamage: "Daño extra con dados",
  resource: "Recurso con usos que se recuperan al descansar",
  spells: "Hechizos siempre preparados",
  hp: "PG máximos extra por nivel",
  other: "Otro efecto (solo texto, con dados opcionales)",
};

export const bonusTargetLabels: Record<Extract<SubclassEffect, { kind: "bonus" }>["target"], string> = {
  ac: "CA",
  attack: "tiradas de ataque",
  damage: "daño",
  save: "tiradas de salvación",
  initiative: "iniciativa",
  speed: "velocidad",
};

const bonusArticle: Record<keyof typeof bonusTargetLabels, string> = {
  ac: "la ",
  attack: "las ",
  damage: "el ",
  save: "las ",
  initiative: "la ",
  speed: "la ",
};

// Un efecto nuevo con valores de partida razonables.
export function newEffect(kind: SubclassEffectKind): SubclassEffect {
  switch (kind) {
    case "skill":
      return { kind, skill: "perception", expertise: false };
    case "save":
      return { kind, ability: "wis" };
    case "proficiency":
      return { kind, text: "" };
    case "bonus":
      return { kind, target: "ac", value: 1, addProficiency: false, condition: "always" };
    case "advantage":
      return { kind, mode: "advantage", on: "save", ability: "dex", skill: null };
    case "extraDamage":
      return { kind, dice: "1d6", damageType: null, note: "" };
    case "resource":
      return { kind, name: "", uses: "proficiency", fixed: 1, ability: "wis", recharge: "long", dice: "" };
    case "spells":
      return { kind, spells: [] };
    case "hp":
      return { kind, perLevel: 1 };
    case "other":
      return { kind, text: "", dice: "" };
  }
}

// Una línea legible para la vista previa y la hoja: "Competencia en Percepción", "+1 a la CA (con armadura)"…
export function describeSubclassEffect(effect: SubclassEffect): string {
  switch (effect.kind) {
    case "skill":
      return `${effect.expertise ? "Pericia" : "Competencia"} en ${skillLabels[effect.skill]}`;
    case "save":
      return `Competencia en salvaciones de ${abilityLabels[effect.ability].long}`;
    case "proficiency":
      return `Competencia: ${effect.text}`;
    case "bonus": {
      const amount = [
        effect.value !== 0 ? formatModifier(effect.value) : "",
        effect.addProficiency ? "+competencia" : "",
      ]
        .filter(Boolean)
        .join(" ");
      const unit = effect.target === "speed" ? " pies" : "";
      const condition = effect.condition === "armored" ? " (con armadura)" : "";
      return `${amount || "+0"}${unit} a ${bonusArticle[effect.target]}${bonusTargetLabels[effect.target]}${condition}`;
    }
    case "advantage": {
      const which =
        effect.on === "initiative"
          ? "la iniciativa"
          : effect.on === "attack"
            ? "las tiradas de ataque"
            : effect.on === "save"
              ? `las salvaciones${effect.ability ? ` de ${abilityLabels[effect.ability].long}` : ""}`
              : effect.skill
                ? `las pruebas de ${skillLabels[effect.skill]}`
                : `las pruebas${effect.ability ? ` de ${abilityLabels[effect.ability].long}` : " de característica"}`;
      return `${effect.mode === "advantage" ? "Ventaja" : "Desventaja"} en ${which}`;
    }
    case "extraDamage":
      return `Daño extra: ${effect.dice}${effect.damageType ? ` de ${damageTypeLabels[effect.damageType]}` : ""}${effect.note ? ` (${effect.note})` : ""}`;
    case "resource": {
      const uses =
        effect.uses === "fixed"
          ? `${effect.fixed} ${effect.fixed === 1 ? "uso" : "usos"}`
          : effect.uses === "proficiency"
            ? "usos igual a tu bonificador por competencia"
            : `usos igual a tu modificador de ${abilityLabels[effect.ability].long} (mínimo 1)`;
      const rest = effect.recharge === "short" ? "descanso corto o largo" : "descanso largo";
      return `${effect.name}: ${uses}, se recuperan tras un ${rest}${effect.dice ? `; tira ${effect.dice}` : ""}`;
    }
    case "spells":
      return `Siempre preparados: ${effect.spells.join(", ")}`;
    case "hp":
      return `+${effect.perLevel} PG máximos por cada nivel de la clase`;
    case "other":
      return `${effect.text}${effect.dice ? ` (tira ${effect.dice})` : ""}`;
  }
}
