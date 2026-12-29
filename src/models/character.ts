import { z } from "zod";

// Versión del formato de datos. Al cambiar la forma del personaje se sube este número
// y se agrega una migración en migrations.ts para convertir los personajes guardados.
export const CURRENT_SCHEMA_VERSION = 6;

export const editionSchema = z.enum(["2014", "2024"]);
export const abilitySchema = z.enum(["str", "dex", "con", "int", "wis", "cha"]);

export const skillIdSchema = z.enum([
  "acrobatics",
  "animalHandling",
  "arcana",
  "athletics",
  "deception",
  "history",
  "insight",
  "intimidation",
  "investigation",
  "medicine",
  "nature",
  "perception",
  "performance",
  "persuasion",
  "religion",
  "sleightOfHand",
  "stealth",
  "survival",
]);

// none = sin competencia · half = media competencia (p. ej. "Aprendiz de mucho" del bardo)
// proficient = competencia · expertise = pericia (doble bonificador)
export const proficiencyLevelSchema = z.enum(["none", "half", "proficient", "expertise"]);

export const itemCategorySchema = z.enum([
  "weapon",
  "armor",
  "shield",
  "gear",
  "consumable",
  "magic",
  "treasure",
  "other",
]);

export const armorTypeSchema = z.enum(["light", "medium", "heavy"]);

export const damageTypeSchema = z.enum([
  "bludgeoning",
  "piercing",
  "slashing",
  "acid",
  "cold",
  "fire",
  "force",
  "lightning",
  "necrotic",
  "poison",
  "psychic",
  "radiant",
  "thunder",
]);
export type DamageType = z.infer<typeof damageTypeSchema>;

// Datos de un arma para calcular su ataque y su daño.
// Propiedades de maestría con armas (2024): Hender, Rozar, Mella, Empujar, Debilitar, Ralentizar, Derribar, Hostigar.
export const weaponMasterySchema = z.enum(["cleave", "graze", "nick", "push", "sap", "slow", "topple", "vex"]);
export type WeaponMastery = z.infer<typeof weaponMasterySchema>;

export const weaponSchema = z.object({
  kind: z.enum(["melee", "ranged"]), // cuerpo a cuerpo o a distancia
  martial: z.boolean(), // marcial (true) o sencilla (false)
  damage: z.string().trim().min(1, "Escribe el daño, por ejemplo 1d8"), // dados de daño, p. ej. "1d8"
  damageType: damageTypeSchema,
  versatile: z.string().trim().nullable().default(null), // daño a dos manos, p. ej. "1d10"
  finesse: z.boolean().default(false), // sutil: puede usar Fuerza o Destreza
  thrown: z.boolean().default(false), // arrojadiza
  range: z.string().default(""), // alcance a distancia, p. ej. "80/320"
  attackBonus: z.number().int().default(0), // arma mágica +1, +2…
  damageBonus: z.number().int().default(0),
  proficient: z.boolean().default(true), // ¿el personaje es competente con esta arma?
  mastery: weaponMasterySchema.nullable().default(null), // propiedad de maestría del arma (2024)
  masteryChosen: z.boolean().default(false), // el personaje eligió esta arma para su Maestría con armas
  extraDice: z.string().trim().nullable().default(null), // dados extra al impactar (arma mágica), p. ej. "2d6"
  extraDamageType: damageTypeSchema.nullable().default(null), // tipo de esos dados extra, p. ej. fuego
});
export type Weapon = z.infer<typeof weaponSchema>;

// off = sin regla de carga · capacity = capacidad máxima (FUE × 15)
// variant = regla opcional de estorbo por niveles (FUE × 5 y FUE × 10)
export const encumbranceRuleSchema = z.enum(["off", "capacity", "variant"]);

// Golpes críticos: double = el doble de dados (manual) · maxPlusRoll = un dado al máximo + uno tirado (regla de casa).
export const criticalRuleSchema = z.enum(["double", "maxPlusRoll"]);

// Tipo de lanzador de conjuros de una clase:
// full = completo · half = medio (paladín, explorador) · third = un tercio (caballero arcano, embaucador arcano)
// pact = magia de pacto (brujo) · none = no lanza conjuros
export const casterTypeSchema = z.enum(["none", "full", "half", "third", "pact"]);

// known = conocido · prepared = preparado · always = siempre preparado (p. ej. conjuros de dominio)
export const spellStatusSchema = z.enum(["known", "prepared", "always"]);

// Dados de golpe posibles según la clase.
export const hitDieSchema = z.union([z.literal(6), z.literal(8), z.literal(10), z.literal(12)]);

// xp = se sube de nivel al alcanzar la experiencia · milestone = el DM decide (hitos)
export const levelModeSchema = z.enum(["xp", "milestone"]);

// Tipo de dote: origen (2024), general, estilo de combate, don épico (2024) u otra.
export const featCategorySchema = z.enum(["origin", "general", "fightingStyle", "epic", "other"]);

// Efecto automático de una dote o rasgo sobre un valor calculado.
// value se suma; si addProficiency es true, también se suma el bonificador por competencia.
// condition "armored" = solo cuenta si llevas una armadura equipada (p. ej. estilo Defensa).
export const featEffectSchema = z.object({
  // hp = PG máximos fijos · hpPerLevel = PG máximos por cada nivel de personaje (como la dote Duro).
  target: z.enum(["ac", "initiative", "speed", "hp", "hpPerLevel"]),
  value: z.number().int("Debe ser un número entero"),
  addProficiency: z.boolean(),
  condition: z.enum(["always", "armored"]),
});

export const featInstanceSchema = z.object({
  id: z.string().min(1), // id de esta dote en el personaje
  featId: z.string().nullable(), // id en el catálogo, o null si es personalizada
  name: z.string().trim().min(1, "La dote necesita un nombre").max(80),
  category: featCategorySchema,
  source: z.string().trim().default(""), // de dónde vino: "Trasfondo: Criminal", "Nivel 4 (Guerrero)"…
  description: z.string().default(""),
  effects: z.array(featEffectSchema),
  // Efectos avanzados (los mismos de los objetos mágicos): salvaciones, ventajas, daño con armas…
  sheetEffects: z.array(z.lazy(() => itemEffectSchema)).default([]),
});

// Un aumento a una característica: de la raza (2014), del trasfondo (2024), de un nivel, de un objeto…
export const abilityBonusSchema = z.object({
  id: z.string().min(1),
  ability: abilitySchema,
  value: z.number().int("Debe ser un número entero").min(-10).max(10),
  source: z.string().trim().min(1, "Indica de dónde viene el aumento"),
});

const abilityScore = z.number().int("Debe ser un número entero").min(1, "El mínimo es 1").max(30, "El máximo es 30");
const coins = z.number().int("Debe ser un número entero").min(0, "No puede ser negativo");

export const characterClassSchema = z.object({
  name: z.string().trim().min(1, "La clase necesita un nombre"),
  subclass: z.string().trim().default(""),
  level: z.number().int().min(1, "El nivel debe ser 1 o mayor"), // sin máximo: reglas de la casa
  casterType: casterTypeSchema.default("none"),
  spellAbility: abilitySchema.nullable().default(null), // característica para lanzar conjuros
  classId: z.string().nullable().default(null), // id en el catálogo ("cleric"…), o null si es personalizada
  hitDie: hitDieSchema.default(8),
});

const proficienciesSchema = z.object({
  saves: z.array(abilitySchema),
  // Solo se guardan las habilidades con algún nivel de competencia; las demás son "none".
  skills: z.array(
    z.object({
      id: skillIdSchema,
      level: proficiencyLevelSchema.exclude(["none"]),
    }),
  ),
});

const combatSchema = z
  .object({
    hpMax: z.number().int("Debe ser un número entero").min(1, "Los PG máximos deben ser al menos 1"),
    hpCurrent: z.number().int("Debe ser un número entero").min(0, "Los PG no pueden ser negativos"),
    hpTemp: z.number().int("Debe ser un número entero").min(0, "Los PG temporales no pueden ser negativos"),
    speed: z.number().int("Debe ser un número entero").min(0, "La velocidad no puede ser negativa"),
    deathSaves: z.object({
      successes: z.number().int().min(0).max(3),
      failures: z.number().int().min(0).max(3),
    }),
    conditions: z.array(z.string()),
    exhaustion: z.number().int().min(0).max(6),
    raging: z.boolean().default(false), // bárbaro: si está en furia (suma daño y da ventaja en FUE)
    sacredWeapon: z.boolean().default(false), // paladín de devoción: Arma sagrada activa (CAR a los ataques)
    bardicInspiration: z.string().nullable().default(null), // dado de Inspiración bárdica recibido ("1d8")
    // Forma salvaje activa (druida): la bestia del bestiario y, en 2014, sus propios PG.
    wildShape: z
      .object({ monsterId: z.string(), name: z.string(), hp: z.number().int().min(0), hpMax: z.number().int().min(0) })
      .nullable()
      .default(null),
    // Bonificador extra a la CA por rasgos o reglas de la casa (p. ej. estilo de combate Defensa).
    acMisc: z.number().int("Debe ser un número entero"),
    // Dados de golpe gastados, por tamaño de dado.
    hitDiceUsed: z.object({
      d6: z.number().int().min(0),
      d8: z.number().int().min(0),
      d10: z.number().int().min(0),
      d12: z.number().int().min(0),
    }),
  })
  .refine((combat) => combat.hpCurrent <= combat.hpMax, {
    message: "Los PG actuales no pueden superar los máximos",
    path: ["hpCurrent"],
  });

// Con qué armas cuenta un efecto: todas, cuerpo a cuerpo, a distancia o pesadas.
export const effectWeaponsSchema = z.enum(["all", "melee", "ranged", "heavy"]).default("all");

// Lo que hace un objeto mágico (o una dote) mientras está activo (equipado, o sintonizado si lo necesita).
export const itemEffectSchema = z.discriminatedUnion("kind", [
  // Fija una característica (Cinturón de fuerza de gigante: FUE 21). Solo sube, nunca baja.
  z.object({ kind: z.literal("setScore"), ability: abilitySchema, score: z.number().int().min(1).max(30) }),
  // Bono a un valor de la hoja (Anillo de protección: +1 CA y +1 salvaciones).
  z.object({
    kind: z.literal("bonus"),
    // check = pruebas de característica (habilidades e iniciativa), p. ej. Piedra de la suerte.
    target: z.enum(["ac", "attack", "damage", "save", "check", "initiative", "speed", "spellAttack", "spellDc"]),
    value: z.number().int().min(-10).max(30),
    condition: z.enum(["always", "unarmored"]).default("always"), // unarmored: sin armadura ni escudo
  }),
  // Ventaja o desventaja en un tipo de tirada (se aplica sola al tirar).
  z.object({
    kind: z.literal("advantage"),
    mode: z.enum(["advantage", "disadvantage"]),
    on: z.enum(["check", "save", "attack", "initiative"]),
    ability: abilitySchema.nullable().default(null),
    skill: skillIdSchema.nullable().default(null),
  }),
  // Resistencia a un tipo de daño (Anillo de resistencia).
  z.object({ kind: z.literal("resistance"), damageType: damageTypeSchema }),
  // Daño fijo extra con ciertas armas (p. ej. tu competencia con armas pesadas).
  z.object({
    kind: z.literal("weaponDamage"),
    value: z.number().int().min(-10).max(30),
    addProficiency: z.boolean().default(false),
    weapons: effectWeaponsSchema,
  }),
  // Ataque poderoso que se activa por arma: penalización al ataque a cambio de daño (−5 / +10).
  z.object({
    kind: z.literal("powerAttack"),
    attack: z.number().int().min(-20).max(0),
    damage: z.number().int().min(0).max(30),
    weapons: effectWeaponsSchema,
  }),
  // Botón de dados extra al impactar o de un ataque adicional (p. ej. 1d4 con el otro extremo del arma).
  z.object({
    kind: z.literal("weaponExtra"),
    label: z.string().trim().min(1, "Ponle nombre al dado extra").max(40),
    dice: z
      .string()
      .trim()
      .regex(/^\d+d\d+(\s*[+-]\s*\d+(d\d+)?)*$/i, 'Los dados deben ser como "1d4" o "1d8+2"'),
    weapons: effectWeaponsSchema,
    note: z.string().trim().max(120).default(""),
  }),
]);
export type ItemEffect = z.infer<typeof itemEffectSchema>;

const diceRegex = /^\d+d\d+([+-]\d+)?$/i;

// Uso de un objeto con cargas o consumible: varita (gasta cargas) o poción (gasta una unidad).
export const itemUseSchema = z.object({
  label: z.string().trim().min(1).max(60), // "Proyectil mágico", "Beber"
  cost: z.number().int().min(0).max(20).default(1), // cargas que gasta (0 = no gasta)
  dice: z.string().trim().regex(diceRegex, 'Los dados deben ser como "8d6" o "2d4+2"'),
  perCharge: z.string().trim().regex(diceRegex).nullable().default(null), // dados extra por cada carga de más
  kind: z.enum(["damage", "healing"]).default("damage"),
  damageType: damageTypeSchema.nullable().default(null),
  save: z
    .object({ ability: abilitySchema, dc: z.number().int().min(1).max(30), half: z.boolean() })
    .nullable()
    .default(null),
});
export type ItemUse = z.infer<typeof itemUseSchema>;

export const inventoryItemSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1, "El objeto necesita un nombre").max(80),
  category: itemCategorySchema,
  description: z.string().default(""),
  quantity: z.number().int("Debe ser un número entero").min(0, "La cantidad no puede ser negativa"),
  weight: z.number().min(0, "El peso no puede ser negativo"), // libras por unidad
  value: z.number().min(0, "El valor no puede ser negativo"), // piezas de oro por unidad
  properties: z.string().default(""),
  equipped: z.boolean(),
  attuned: z.boolean(),
  requiresAttunement: z.boolean().default(false), // si necesita sintonización para funcionar
  effects: z.array(itemEffectSchema).default([]), // efectos calculables del objeto mágico
  // Usos o cargas (pociones, varitas). null = el objeto no tiene usos.
  charges: z
    .object({
      current: z.number().int().min(0),
      max: z.number().int().min(1, "El máximo de usos debe ser al menos 1"),
    })
    .nullable(),
  uses: z.array(itemUseSchema).max(6).default([]), // botones de uso (varitas, pociones)
  rechargeDice: z.string().trim().regex(diceRegex).nullable().default(null), // cargas que recupera al amanecer
  // Solo para armaduras. null = no es armadura.
  armor: z
    .object({
      type: armorTypeSchema,
      baseAc: z.number().int().min(0),
      stealthDisadvantage: z.boolean(),
    })
    .nullable(),
  // Suma a la CA si está equipado: escudos (+2), armaduras mágicas (+1), anillos de protección…
  acBonus: z.number().int("Debe ser un número entero"),
  // Solo para armas. null = no es arma (o es un arma sin datos de ataque).
  weapon: weaponSchema.nullable().default(null),
});

const spellcastingSchema = z.object({
  // Hechizos del personaje. Solo se guarda el id; los datos del hechizo viven en el catálogo.
  spells: z.array(
    z.object({
      spellId: z.string().min(1),
      status: spellStatusSchema,
    }),
  ),
  // Espacios gastados por nivel de conjuro: posición 0 = nivel 1 … posición 8 = nivel 9.
  slotsUsed: z.array(z.number().int().min(0)).length(9),
  pactSlotsUsed: z.number().int().min(0),
  concentration: z.string().nullable(), // id del hechizo en el que se concentra, o null
});

export const characterSchema = z.object({
  id: z.string().min(1),
  schemaVersion: z.literal(CURRENT_SCHEMA_VERSION),
  edition: editionSchema,
  name: z.string().trim().min(1, "El personaje necesita un nombre").max(80),
  classes: z.array(characterClassSchema).min(1), // lista: permite multiclase
  species: z.string().trim().default(""),
  speciesId: z.string().nullable().default(null), // id en el catálogo, o null si se escribió a mano
  background: z.string().trim().default(""),
  backgroundId: z.string().nullable().default(null),
  alignment: z.string().trim().default(""),
  xp: z.number().int("Debe ser un número entero").min(0, "La experiencia no puede ser negativa").default(0),
  levelMode: levelModeSchema.default("xp"),
  // Mesa cuyo DM controla la XP de este personaje (null = la controla el jugador).
  // Mesa cuyo DM controla la experiencia y la forma de subir de nivel de este personaje.
  dmTable: z
    .object({ id: z.string(), name: z.string(), levelMode: levelModeSchema.default("xp") })
    .nullable()
    .default(null),
  // Subidas de nivel que el DM otorgó por hito y aún no se usan.
  levelUpsAvailable: z.number().int().min(0).default(0),
  // Retrato: imagen pequeña (data URL WebP o JPEG) que sube el jugador. null = se muestra la inicial.
  portrait: z
    .string()
    .max(300_000, "El retrato es demasiado grande")
    .refine((value) => /^data:image\/(webp|jpeg|png);base64,/.test(value), "El retrato debe ser una imagen")
    .nullable()
    .default(null),
  abilityScores: z.object({
    str: abilityScore,
    dex: abilityScore,
    con: abilityScore,
    int: abilityScore,
    wis: abilityScore,
    cha: abilityScore,
  }),
  // Las puntuaciones de arriba son la base; estos aumentos se suman para obtener la puntuación final.
  abilityBonuses: z.array(abilityBonusSchema),
  feats: z.array(featInstanceSchema),
  proficiencies: proficienciesSchema,
  combat: combatSchema,
  inventory: z.array(inventoryItemSchema),
  currency: z.object({ cp: coins, sp: coins, ep: coins, gp: coins, pp: coins }),
  spellcasting: spellcastingSchema,
  inspiration: z.number().int().min(0, "La inspiración no puede ser negativa"),
  // Usos gastados de recursos de clase (Furia, Oleada de acción…). Clave "clase:recurso"; lo que no está = 0.
  resourcesUsed: z.record(z.string(), z.number().int().min(0)).default({}),
  // Opciones elegidas de los rasgos de clase (Explosión agonizante, Golpes benditos, elemento del dragón…).
  // Clave "clase:opción"; ver rules/core/casterCombat.ts.
  classChoices: z.record(z.string(), z.string()).default({}),
  // PG extra de dotes y especie ya sumados a combat.hpMax (para ajustar la diferencia cuando cambian).
  hpBonusApplied: z.number().int().default(0),
  // Modificador de CON con el que están calculados los PG máximos. Si la CON cambia (aumentos del trasfondo,
  // mejoras de característica…), los PG máximos se ajustan la diferencia por cada nivel. null = aún no se sabe
  // (personajes de antes): se toma el actual sin tocar los PG.
  hpConModApplied: z.number().int().nullable().default(null),
  houseRules: z.object({
    encumbrance: encumbranceRuleSchema,
    maxInspiration: z.number().int().min(1, "El máximo de inspiración debe ser al menos 1"),
    critical: criticalRuleSchema.default("double"),
  }),
  notes: z.object({
    appearance: z.string().default(""),
    backstory: z.string().default(""),
    personal: z.string().default(""),
  }),
  createdAt: z.string(),
  updatedAt: z.string(),
  deletedAt: z.string().nullable().default(null), // con fecha = está en la papelera
});

export type Edition = z.infer<typeof editionSchema>;
export type Ability = z.infer<typeof abilitySchema>;
export type CriticalRule = z.infer<typeof criticalRuleSchema>;
export type SkillId = z.infer<typeof skillIdSchema>;
export type ProficiencyLevel = z.infer<typeof proficiencyLevelSchema>;
export type ItemCategory = z.infer<typeof itemCategorySchema>;
export type ArmorType = z.infer<typeof armorTypeSchema>;
export type EncumbranceRule = z.infer<typeof encumbranceRuleSchema>;
export type CasterType = z.infer<typeof casterTypeSchema>;
export type HitDie = z.infer<typeof hitDieSchema>;
export type LevelMode = z.infer<typeof levelModeSchema>;
export type FeatCategory = z.infer<typeof featCategorySchema>;
export type FeatEffect = z.infer<typeof featEffectSchema>;
export type FeatInstance = z.infer<typeof featInstanceSchema>;
export type AbilityBonus = z.infer<typeof abilityBonusSchema>;
export type SpellStatus = z.infer<typeof spellStatusSchema>;
export type InventoryItem = z.infer<typeof inventoryItemSchema>;
export type CharacterClass = z.infer<typeof characterClassSchema>;
export type Character = z.infer<typeof characterSchema>;
export type Currency = Character["currency"];

// Lo mínimo que se pide al crear un personaje nuevo.
export const newCharacterInputSchema = characterSchema.pick({
  edition: true,
  name: true,
  classes: true,
  species: true,
  background: true,
  alignment: true,
});
export type NewCharacterInput = z.input<typeof newCharacterInputSchema>;

export function defaultProficiencies(): Character["proficiencies"] {
  return { saves: [], skills: [] };
}

export function defaultCombat(): Character["combat"] {
  return {
    hpMax: 1,
    hpCurrent: 1,
    hpTemp: 0,
    speed: 30,
    deathSaves: { successes: 0, failures: 0 },
    conditions: [],
    exhaustion: 0,
    raging: false,
    sacredWeapon: false,
    bardicInspiration: null,
    wildShape: null,
    acMisc: 0,
    hitDiceUsed: { d6: 0, d8: 0, d10: 0, d12: 0 },
  };
}

export function defaultCurrency(): Currency {
  return { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 };
}

export function defaultSpellcasting(): Character["spellcasting"] {
  return {
    spells: [],
    slotsUsed: [0, 0, 0, 0, 0, 0, 0, 0, 0],
    pactSlotsUsed: 0,
    concentration: null,
  };
}

export function defaultHouseRules(): Character["houseRules"] {
  return { encumbrance: "off", maxInspiration: 1, critical: "double" };
}

// Valores iniciales de todo lo que no se pide al crear el personaje.
// Si en el futuro se agregan campos, solo se cambia esta función.
export function defaultCharacterData(): Pick<
  Character,
  | "xp"
  | "levelMode"
  | "dmTable"
  | "levelUpsAvailable"
  | "portrait"
  | "speciesId"
  | "backgroundId"
  | "abilityBonuses"
  | "feats"
  | "abilityScores"
  | "proficiencies"
  | "combat"
  | "inventory"
  | "currency"
  | "spellcasting"
  | "inspiration"
  | "resourcesUsed"
  | "classChoices"
  | "hpBonusApplied"
  | "hpConModApplied"
  | "houseRules"
  | "notes"
> {
  return {
    xp: 0,
    levelMode: "xp",
    dmTable: null,
    levelUpsAvailable: 0,
    portrait: null,
    speciesId: null,
    backgroundId: null,
    abilityBonuses: [],
    feats: [],
    abilityScores: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
    proficiencies: defaultProficiencies(),
    combat: defaultCombat(),
    inventory: [],
    currency: defaultCurrency(),
    spellcasting: defaultSpellcasting(),
    inspiration: 0,
    resourcesUsed: {},
    classChoices: {},
    hpBonusApplied: 0,
    hpConModApplied: null,
    houseRules: defaultHouseRules(),
    notes: { appearance: "", backstory: "", personal: "" },
  };
}

// Nivel total del personaje: la suma de todas sus clases.
export function totalLevel(character: { classes: Pick<CharacterClass, "level">[] }): number {
  return character.classes.reduce((sum, characterClass) => sum + characterClass.level, 0);
}
