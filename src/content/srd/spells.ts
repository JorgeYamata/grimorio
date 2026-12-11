import type { Edition } from "../../models/character";
import { spellEffectSchema, type Spell, type SpellEffect, type SpellEffectInput } from "../../models/spell";
import generatedData from "./data/hechizos-srd.json";
import { srdSpellEffect } from "./spellEffects";

type SpellData = Omit<Spell, "id" | "edition" | "source" | "effect"> & {
  effect?: SpellEffect | null;
};

// Tiradas del hechizo; lo que no se indica toma su valor por defecto.
const effect = (input: SpellEffectInput): SpellEffect => spellEffectSchema.parse(input);

// Crea la versión 2014 (SRD 5.1) y la versión 2024 (SRD 5.2.1) de un hechizo.
// "changes2024" contiene solo lo que cambió con las reglas 2024.
function bothEditions(key: string, data: SpellData, changes2024: Partial<SpellData> = {}): Spell[] {
  const effect2014 = data.effect ?? null;
  const effect2024 = changes2024.effect !== undefined ? changes2024.effect : effect2014;
  return [
    {
      ...data,
      effect: effect2014,
      id: `srd51:${key}`,
      edition: "2014",
      source: "SRD 5.1",
    },
    {
      ...data,
      ...changes2024,
      effect: effect2024,
      id: `srd521:${key}`,
      edition: "2024",
      source: "SRD 5.2.1",
    },
  ];
}

const VS = {
  verbal: true,
  somatic: true,
  material: false,
  materialDescription: "",
};

// Muestra inicial escrita a mano (resúmenes). Cada hechizo se reemplaza por su versión
// con el texto oficial cuando entra en data/hechizos-srd.json (se agregan por lotes).
const HAND_WRITTEN_SPELLS: Spell[] = [
  ...bothEditions("fire-bolt", {
    name: "Descarga de fuego",
    level: 0,
    school: "evocation",
    castingTime: "1 acción",
    range: "120 pies",
    components: VS,
    duration: "Instantánea",
    concentration: false,
    ritual: false,
    classes: ["sorcerer", "wizard"],
    description:
      "Ataque de conjuro a distancia contra una criatura u objeto. Si impacta, causa 1d10 de daño de fuego. Los objetos inflamables que nadie lleve puestos se prenden.",
    higherLevels: "El daño aumenta en 1d10 en los niveles de personaje 5, 11 y 17.",
    effect: effect({
      resolution: "attack",
      dice: "1d10",
      damageType: "fire",
      cantripScaling: "dice",
    }),
  }),
  ...bothEditions("sacred-flame", {
    name: "Llama sagrada",
    level: 0,
    school: "evocation",
    castingTime: "1 acción",
    range: "60 pies",
    components: VS,
    duration: "Instantánea",
    concentration: false,
    ritual: false,
    classes: ["cleric"],
    description:
      "Una criatura que puedas ver hace una salvación de Destreza. Si falla, sufre 1d8 de daño radiante. La cobertura no la protege.",
    higherLevels: "El daño aumenta en 1d8 en los niveles de personaje 5, 11 y 17.",
    effect: effect({
      resolution: "save",
      save: "dex",
      dice: "1d8",
      damageType: "radiant",
      cantripScaling: "dice",
    }),
  }),
  ...bothEditions("light", {
    name: "Luz",
    level: 0,
    school: "evocation",
    castingTime: "1 acción",
    range: "Toque",
    components: {
      verbal: true,
      somatic: false,
      material: true,
      materialDescription: "una luciérnaga o musgo fosforescente",
    },
    duration: "1 hora",
    concentration: false,
    ritual: false,
    classes: ["bard", "cleric", "sorcerer", "wizard"],
    description: "Un objeto que toques emite luz brillante en 20 pies a su alrededor y luz tenue 20 pies más allá.",
    higherLevels: "",
  }),
  ...bothEditions("magic-missile", {
    name: "Proyectil mágico",
    level: 1,
    school: "evocation",
    castingTime: "1 acción",
    range: "120 pies",
    components: VS,
    duration: "Instantánea",
    concentration: false,
    ritual: false,
    classes: ["sorcerer", "wizard"],
    description:
      "Creas tres dardos de energía que impactan automáticamente. Cada dardo causa 1d4 + 1 de daño de fuerza; puedes repartirlos entre varios objetivos.",
    higherLevels: "Un dardo adicional por cada nivel de espacio por encima del 1.",
    effect: effect({
      resolution: "auto",
      dice: "1d4",
      bonus: 1,
      damageType: "force",
      instances: 3,
      upcastInstances: 1,
    }),
  }),
  ...bothEditions("shield", {
    name: "Escudo",
    level: 1,
    school: "abjuration",
    castingTime: "1 reacción, cuando te impacta un ataque o eres objetivo de Proyectil mágico",
    range: "Personal",
    components: VS,
    duration: "1 asalto",
    concentration: false,
    ritual: false,
    classes: ["sorcerer", "wizard"],
    description:
      "Obtienes +5 a la CA hasta el inicio de tu siguiente turno, incluso contra el ataque que lo provocó, y no sufres daño de Proyectil mágico.",
    higherLevels: "",
  }),
  ...bothEditions(
    "cure-wounds",
    {
      name: "Curar heridas",
      level: 1,
      school: "evocation",
      castingTime: "1 acción",
      range: "Toque",
      components: VS,
      duration: "Instantánea",
      concentration: false,
      ritual: false,
      classes: ["bard", "cleric", "druid", "paladin", "ranger"],
      description:
        "Una criatura que toques recupera 1d8 + tu modificador de característica para conjuros en puntos de golpe.",
      higherLevels: "La curación aumenta en 1d8 por cada nivel de espacio por encima del 1.",
      effect: effect({
        resolution: "heal",
        dice: "1d8",
        addModifier: true,
        upcastDice: "1d8",
      }),
    },
    {
      school: "abjuration",
      description:
        "Una criatura que toques recupera 2d8 + tu modificador de característica para conjuros en puntos de golpe.",
      higherLevels: "La curación aumenta en 2d8 por cada nivel de espacio por encima del 1.",
      effect: effect({
        resolution: "heal",
        dice: "2d8",
        addModifier: true,
        upcastDice: "2d8",
      }),
    },
  ),
  ...bothEditions(
    "healing-word",
    {
      name: "Palabra curativa",
      level: 1,
      school: "evocation",
      castingTime: "1 acción adicional",
      range: "60 pies",
      components: {
        verbal: true,
        somatic: false,
        material: false,
        materialDescription: "",
      },
      duration: "Instantánea",
      concentration: false,
      ritual: false,
      classes: ["bard", "cleric", "druid"],
      description:
        "Una criatura que puedas ver recupera 1d4 + tu modificador de característica para conjuros en puntos de golpe.",
      higherLevels: "La curación aumenta en 1d4 por cada nivel de espacio por encima del 1.",
      effect: effect({
        resolution: "heal",
        dice: "1d4",
        addModifier: true,
        upcastDice: "1d4",
      }),
    },
    {
      school: "abjuration",
      description:
        "Una criatura que puedas ver recupera 2d4 + tu modificador de característica para conjuros en puntos de golpe.",
      higherLevels: "La curación aumenta en 2d4 por cada nivel de espacio por encima del 1.",
      effect: effect({
        resolution: "heal",
        dice: "2d4",
        addModifier: true,
        upcastDice: "2d4",
      }),
    },
  ),
  ...bothEditions(
    "bless",
    {
      name: "Bendecir",
      level: 1,
      school: "enchantment",
      castingTime: "1 acción",
      range: "30 pies",
      components: {
        verbal: true,
        somatic: true,
        material: true,
        materialDescription: "agua bendita",
      },
      duration: "Concentración, hasta 1 minuto",
      concentration: true,
      ritual: false,
      classes: ["cleric", "paladin"],
      description: "Hasta tres criaturas suman 1d4 a sus tiradas de ataque y de salvación mientras dure el conjuro.",
      higherLevels: "Una criatura adicional por cada nivel de espacio por encima del 1.",
    },
    {
      components: {
        verbal: true,
        somatic: true,
        material: true,
        materialDescription: "un símbolo sagrado",
      },
    },
  ),
  ...bothEditions("hold-person", {
    name: "Inmovilizar persona",
    level: 2,
    school: "enchantment",
    castingTime: "1 acción",
    range: "60 pies",
    components: {
      verbal: true,
      somatic: true,
      material: true,
      materialDescription: "un trozo pequeño y recto de hierro",
    },
    duration: "Concentración, hasta 1 minuto",
    concentration: true,
    ritual: false,
    classes: ["bard", "cleric", "druid", "sorcerer", "warlock", "wizard"],
    description:
      "Un humanoide que puedas ver hace una salvación de Sabiduría o queda paralizado. Repite la salvación al final de cada uno de sus turnos.",
    higherLevels: "Un humanoide adicional por cada nivel de espacio por encima del 2.",
    effect: effect({ resolution: "save", save: "wis" }),
  }),
  ...bothEditions(
    "spiritual-weapon",
    {
      name: "Arma espiritual",
      level: 2,
      school: "evocation",
      castingTime: "1 acción adicional",
      range: "60 pies",
      components: VS,
      duration: "1 minuto",
      concentration: false,
      ritual: false,
      classes: ["cleric"],
      description:
        "Creas un arma espectral flotante. Al lanzarlo, y con una acción adicional en turnos posteriores, haces un ataque de conjuro cuerpo a cuerpo que causa 1d8 + tu modificador de característica para conjuros de daño de fuerza.",
      higherLevels: "El daño aumenta en 1d8 por cada dos niveles de espacio por encima del 2.",
      effect: effect({
        resolution: "attack",
        dice: "1d8",
        addModifier: true,
        damageType: "force",
        upcastDice: "1d8",
        upcastEvery: 2,
      }),
    },
    {
      duration: "Concentración, hasta 1 minuto",
      concentration: true,
      higherLevels: "El daño aumenta en 1d8 por cada nivel de espacio por encima del 2.",
      effect: effect({
        resolution: "attack",
        dice: "1d8",
        addModifier: true,
        damageType: "force",
        upcastDice: "1d8",
      }),
    },
  ),
  ...bothEditions("fireball", {
    name: "Bola de fuego",
    level: 3,
    school: "evocation",
    castingTime: "1 acción",
    range: "150 pies",
    components: {
      verbal: true,
      somatic: true,
      material: true,
      materialDescription: "una bolita de guano de murciélago y azufre",
    },
    duration: "Instantánea",
    concentration: false,
    ritual: false,
    classes: ["sorcerer", "wizard"],
    description:
      "Una explosión de fuego en una esfera de 20 pies de radio. Cada criatura dentro hace una salvación de Destreza: sufre 8d6 de daño de fuego si falla, o la mitad si la supera.",
    higherLevels: "El daño aumenta en 1d6 por cada nivel de espacio por encima del 3.",
    effect: effect({
      resolution: "save",
      save: "dex",
      halfOnSave: true,
      dice: "8d6",
      damageType: "fire",
      upcastDice: "1d6",
    }),
  }),
];

// Registro de data/hechizos-srd.json (lo genera scripts/srd/build_spells.py).
type GeneratedSpell = Omit<Spell, "id" | "edition" | "source" | "effect" | "updatedAt"> & {
  key: string;
  edition: Edition;
};

const GENERATED = generatedData as unknown as GeneratedSpell[];

// 2014: texto oficial del SRD 5.1 en español. 2024: traducción fiel del SRD 5.2.1.
// Ambos con licencia CC-BY-4.0 (ver la pantalla de Créditos).
const generatedSpells: Spell[] = GENERATED.map(({ key, edition, ...data }) => ({
  ...data,
  id: `${edition === "2014" ? "srd51" : "srd521"}:${key}`,
  edition,
  source: edition === "2014" ? "SRD 5.1" : "SRD 5.2.1",
  effect: srdSpellEffect(key, edition),
}));

const generatedIds = new Set(generatedSpells.map((spell) => spell.id));

export const SRD_SPELLS: Spell[] = [
  ...generatedSpells,
  ...HAND_WRITTEN_SPELLS.filter((spell) => !generatedIds.has(spell.id)),
];
