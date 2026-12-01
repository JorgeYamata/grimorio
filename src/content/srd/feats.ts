import type { Edition, FeatCategory, FeatEffect } from "../../models/character";

export interface FeatDefinition {
  id: string;
  edition: Edition;
  source: string;
  name: string;
  category: FeatCategory;
  description: string; // resumen escrito para la app, no el texto completo del SRD
  effects: FeatEffect[]; // lo que la app aplica sola
}

const SRD51 = { edition: "2014" as const, source: "SRD 5.1" };
const SRD521 = { edition: "2024" as const, source: "SRD 5.2.1" };

const plusOneAc: FeatEffect = { target: "ac", value: 1, addProficiency: false, condition: "armored" };

// Las descripciones son resúmenes de las reglas; consulta el texto completo en tu manual o en el SRD.
export const FEATS: FeatDefinition[] = [
  // ----- Reglas 2014 (SRD 5.1) -----
  {
    ...SRD51,
    id: "srd51:ability-score-improvement",
    name: "Mejora de característica",
    category: "general",
    description: "Aumenta una característica en 2, o dos características en 1. Ninguna puede pasar de 20.",
    effects: [],
  },
  {
    ...SRD51,
    id: "srd51:grappler",
    name: "Apresador",
    category: "general",
    description:
      "Requisito: Fuerza 13. Tienes ventaja en los ataques contra la criatura que agarras y puedes intentar inmovilizarla.",
    effects: [],
  },
  {
    ...SRD51,
    id: "srd51:fighting-style-archery",
    name: "Estilo de combate: Tiro con arco",
    category: "fightingStyle",
    description: "+2 a las tiradas de ataque con armas a distancia.",
    effects: [],
  },
  {
    ...SRD51,
    id: "srd51:fighting-style-defense",
    name: "Estilo de combate: Defensa",
    category: "fightingStyle",
    description: "+1 a la CA mientras llevas armadura.",
    effects: [plusOneAc],
  },
  {
    ...SRD51,
    id: "srd51:fighting-style-dueling",
    name: "Estilo de combate: Duelista",
    category: "fightingStyle",
    description: "+2 al daño con un arma cuerpo a cuerpo empuñada en una mano, sin otra arma.",
    effects: [],
  },
  {
    ...SRD51,
    id: "srd51:fighting-style-great-weapon",
    name: "Estilo de combate: Armas grandes",
    category: "fightingStyle",
    description: "Con armas a dos manos, puedes volver a tirar los dados de daño que saquen 1 o 2.",
    effects: [],
  },
  {
    ...SRD51,
    id: "srd51:fighting-style-two-weapon",
    name: "Estilo de combate: Dos armas",
    category: "fightingStyle",
    description: "Sumas tu modificador de característica al daño del ataque con la segunda arma.",
    effects: [],
  },

  // ----- Reglas 2024 (SRD 5.2.1) -----
  {
    ...SRD521,
    id: "srd521:alert",
    name: "Alerta",
    category: "origin",
    description:
      "Sumas tu bonificador por competencia a la iniciativa. Al tirar iniciativa, puedes intercambiarla con un aliado dispuesto.",
    effects: [{ target: "initiative", value: 0, addProficiency: true, condition: "always" }],
  },
  {
    ...SRD521,
    id: "srd521:magic-initiate-cleric",
    name: "Iniciado en la magia (Clérigo)",
    category: "origin",
    description:
      "Aprendes dos trucos y un conjuro de nivel 1 de la lista del clérigo. Puedes lanzar ese conjuro una vez por descanso largo sin gastar espacio.",
    effects: [],
  },
  {
    ...SRD521,
    id: "srd521:magic-initiate-druid",
    name: "Iniciado en la magia (Druida)",
    category: "origin",
    description:
      "Aprendes dos trucos y un conjuro de nivel 1 de la lista del druida. Puedes lanzar ese conjuro una vez por descanso largo sin gastar espacio.",
    effects: [],
  },
  {
    ...SRD521,
    id: "srd521:magic-initiate-wizard",
    name: "Iniciado en la magia (Mago)",
    category: "origin",
    description:
      "Aprendes dos trucos y un conjuro de nivel 1 de la lista del mago. Puedes lanzar ese conjuro una vez por descanso largo sin gastar espacio.",
    effects: [],
  },
  {
    ...SRD521,
    id: "srd521:savage-attacker",
    name: "Atacante salvaje",
    category: "origin",
    description:
      "Una vez por turno, al impactar con un arma, puedes tirar dos veces sus dados de daño y quedarte con el resultado que prefieras.",
    effects: [],
  },
  {
    ...SRD521,
    id: "srd521:skilled",
    name: "Habilidoso",
    category: "origin",
    description: "Obtienes competencia en tres habilidades o herramientas a tu elección. Márcalas en Atributos.",
    effects: [],
  },
  {
    ...SRD521,
    id: "srd521:ability-score-improvement",
    name: "Mejora de característica",
    category: "general",
    description: "Aumenta una característica en 2, o dos características en 1. Ninguna puede pasar de 20.",
    effects: [],
  },
  {
    ...SRD521,
    id: "srd521:grappler",
    name: "Apresador",
    category: "general",
    description:
      "+1 a Fuerza o Destreza. Puedes golpear y agarrar con el mismo ataque, y tienes ventaja al atacar a quien agarras.",
    effects: [],
  },
  {
    ...SRD521,
    id: "srd521:fighting-style-archery",
    name: "Estilo de combate: Tiro con arco",
    category: "fightingStyle",
    description: "+2 a las tiradas de ataque con armas a distancia.",
    effects: [],
  },
  {
    ...SRD521,
    id: "srd521:fighting-style-defense",
    name: "Estilo de combate: Defensa",
    category: "fightingStyle",
    description: "+1 a la CA mientras llevas armadura ligera, intermedia o pesada.",
    effects: [plusOneAc],
  },
  {
    ...SRD521,
    id: "srd521:fighting-style-great-weapon",
    name: "Estilo de combate: Armas grandes",
    category: "fightingStyle",
    description: "Con armas a dos manos o versátiles a dos manos, los dados de daño que saquen 1 o 2 cuentan como 3.",
    effects: [],
  },
  {
    ...SRD521,
    id: "srd521:fighting-style-two-weapon",
    name: "Estilo de combate: Dos armas",
    category: "fightingStyle",
    description: "Sumas tu modificador de característica al daño del ataque adicional con la segunda arma.",
    effects: [],
  },
  {
    ...SRD521,
    id: "srd521:boon-of-combat-prowess",
    name: "Don de destreza en combate",
    category: "epic",
    description:
      "Don épico (nivel 19). Una vez por turno, puedes convertir un ataque fallido en impacto. +1 a una característica (máximo 30).",
    effects: [],
  },
  {
    ...SRD521,
    id: "srd521:boon-of-dimensional-travel",
    name: "Don del viaje dimensional",
    category: "epic",
    description:
      "Don épico (nivel 19). Después de atacar o lanzar un conjuro, puedes teletransportarte una distancia corta. +1 a una característica (máximo 30).",
    effects: [],
  },
  {
    ...SRD521,
    id: "srd521:boon-of-fate",
    name: "Don del destino",
    category: "epic",
    description:
      "Don épico (nivel 19). Puedes alterar con 2d4 una prueba d20 de una criatura cercana. +1 a una característica (máximo 30).",
    effects: [],
  },
  {
    ...SRD521,
    id: "srd521:boon-of-irresistible-offense",
    name: "Don de ofensiva irresistible",
    category: "epic",
    description:
      "Don épico (nivel 19). Tu daño contundente, perforante y cortante ignora la resistencia. +1 a Fuerza o Destreza (máximo 30).",
    effects: [],
  },
  {
    ...SRD521,
    id: "srd521:boon-of-spell-recall",
    name: "Don de recordar conjuros",
    category: "epic",
    description:
      "Don épico (nivel 19). Una vez por descanso largo, lanzas un conjuro de nivel 1 a 4 sin gastar espacio. +1 a Inteligencia, Sabiduría o Carisma (máximo 30).",
    effects: [],
  },
  {
    ...SRD521,
    id: "srd521:boon-of-the-night-spirit",
    name: "Don del espíritu nocturno",
    category: "epic",
    description:
      "Don épico (nivel 19). En luz tenue u oscuridad puedes volverte invisible y resistes casi todo el daño. +1 a una característica (máximo 30).",
    effects: [],
  },
  {
    ...SRD521,
    id: "srd521:boon-of-truesight",
    name: "Don de visión verdadera",
    category: "epic",
    description: "Don épico (nivel 19). Obtienes visión verdadera a corta distancia. +1 a una característica (máximo 30).",
    effects: [],
  },
];
