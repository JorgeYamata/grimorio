import type { Edition, FeatCategory, FeatEffect, ItemEffect } from "../../models/character";

export interface FeatDefinition {
  id: string;
  edition: Edition;
  source: string;
  name: string;
  category: FeatCategory;
  description: string; // resumen corto escrito para la app
  // Texto completo del SRD (CC-BY-4.0): 2014 es el texto oficial en español del SRD 5.1;
  // 2024 es nuestra traducción del SRD 5.2.1. Párrafos separados por línea en blanco;
  // "**Nombre.**" al inicio de un párrafo se muestra en negritas.
  text: string;
  effects: FeatEffect[]; // lo que la app aplica sola
  sheetEffects?: ItemEffect[]; // efectos avanzados (solo las dotes de paquetes)
  prerequisite?: string; // requisito (solo las dotes de paquetes)
}

const SRD51 = { edition: "2014" as const, source: "SRD 5.1" };
const SRD521 = { edition: "2024" as const, source: "SRD 5.2.1" };

const plusOneAc: FeatEffect = { target: "ac", value: 1, addProficiency: false, condition: "armored" };

export const FEATS: FeatDefinition[] = [
  // ----- Reglas 2014 (SRD 5.1) -----
  {
    ...SRD51,
    id: "srd51:ability-score-improvement",
    name: "Mejora de característica",
    category: "general",
    description: "Aumenta una característica en 2, o dos características en 1. Ninguna puede pasar de 20.",
    text: "Cuando tu clase te da este rasgo, puedes elegir una puntuación de característica y aumentarla en 2, o dos puntuaciones de característica y aumentarlas en 1 cada una. Como es habitual, no puedes aumentar una puntuación de característica por encima de 20 con este rasgo.\n\nSi usas la regla opcional de las dotes, puedes renunciar a este rasgo para elegir una dote en su lugar.",
    effects: [],
  },
  {
    ...SRD51,
    id: "srd51:grappler",
    name: "Apresador",
    category: "general",
    description:
      "Requisito: Fuerza 13. Tienes ventaja en los ataques contra la criatura que agarras y puedes intentar inmovilizarla.",
    text: "Requisito: Fuerza 13 o más\n\nHas desarrollado las habilidades necesarias para pelear bien en distancias muy cortas. Obtienes los siguientes beneficios:\n\n• Tienes ventaja en las tiradas de ataque contra una criatura a la que estés agarrando.\n\n• Puedes emplear tu acción para inmovilizar a una criatura a la que tengas agarrada. Para ello, haz otra prueba de agarrar. Si la superas, la criatura y tú estaréis apresados hasta que el agarre termine.",
    effects: [],
  },
  {
    ...SRD51,
    id: "srd51:fighting-style-archery",
    name: "Estilo de combate: Tiro con arco",
    category: "fightingStyle",
    description: "+2 a las tiradas de ataque con armas a distancia.",
    text: "Recibes un bonificador de +2 a las tiradas de ataque con armas a distancia.",
    effects: [],
  },
  {
    ...SRD51,
    id: "srd51:fighting-style-defense",
    name: "Estilo de combate: Defensa",
    category: "fightingStyle",
    description: "+1 a la CA mientras llevas armadura.",
    text: "Recibes un bonificador de +1 a la CA cuando lleves puesta cualquier armadura.",
    effects: [plusOneAc],
  },
  {
    ...SRD51,
    id: "srd51:fighting-style-dueling",
    name: "Estilo de combate: Duelo",
    category: "fightingStyle",
    description: "+2 al daño con un arma cuerpo a cuerpo empuñada en una mano, sin otra arma.",
    text: "Cuando empuñes una única arma cuerpo a cuerpo con una mano, recibes un bonificador de +2 a tus tiradas de daño con esa arma.",
    effects: [],
  },
  {
    ...SRD51,
    id: "srd51:fighting-style-great-weapon",
    name: "Estilo de combate: Combate con armas a dos manos",
    category: "fightingStyle",
    description: "Con armas a dos manos, puedes volver a tirar los dados de daño que saquen 1 o 2.",
    text: "Si sacas un 1 o un 2 en alguno de los dados de daño de un ataque hecho con un arma cuerpo a cuerpo que empuñes con las dos manos, puedes volver a tirar el dado en cuestión. Debes usar el nuevo resultado, incluso aunque este sea un 1 o un 2. Para obtener este beneficio, el arma debe poseer la propiedad “versátil” o “a dos manos”.",
    effects: [],
  },
  {
    ...SRD51,
    id: "srd51:fighting-style-two-weapon",
    name: "Estilo de combate: Combate con dos armas",
    category: "fightingStyle",
    description: "Sumas tu modificador de característica al daño del ataque con la segunda arma.",
    text: "Cuando estés combatiendo con dos armas, puedes sumar tu modificador por característica al daño del segundo ataque.",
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
    text: "Dote de origen\n\nObtienes los siguientes beneficios.\n\n**Competencia en iniciativa.** Cuando tiras iniciativa, puedes sumar tu bonificador por competencia a la tirada.\n\n**Intercambio de iniciativa.** Inmediatamente después de tirar iniciativa, puedes intercambiar tu iniciativa con la de un aliado dispuesto que participe en el mismo combate. No puedes hacer este intercambio si tú o el aliado tenéis el estado incapacitado.",
    effects: [{ target: "initiative", value: 0, addProficiency: true, condition: "always" }],
  },
  {
    ...SRD521,
    id: "srd521:magic-initiate-cleric",
    name: "Iniciado en la magia (Clérigo)",
    category: "origin",
    description:
      "Aprendes dos trucos y un conjuro de nivel 1 de la lista del clérigo. Puedes lanzar ese conjuro una vez por descanso largo sin gastar espacio.",
    text: "Dote de origen\n\nObtienes los siguientes beneficios.\n\n**Dos trucos.** Aprendes dos trucos de tu elección de la lista de conjuros de clérigo. Inteligencia, Sabiduría o Carisma es tu aptitud mágica para los conjuros de esta dote (elígela cuando escojas la dote).\n\n**Conjuro de nivel 1.** Elige un conjuro de nivel 1 de la misma lista que elegiste para los trucos de esta dote. Siempre tienes ese conjuro preparado. Puedes lanzarlo una vez sin gastar un espacio de conjuro, y recuperas la capacidad de lanzarlo así cuando terminas un descanso largo. También puedes lanzar el conjuro usando cualquier espacio de conjuro que tengas.\n\n**Cambio de conjuro.** Cada vez que subes de nivel, puedes sustituir uno de los conjuros que elegiste para esta dote por otro conjuro del mismo nivel de la lista elegida.\n\n**Repetible.** Puedes escoger esta dote más de una vez, pero debes elegir una lista de conjuros distinta cada vez.",
    effects: [],
  },
  {
    ...SRD521,
    id: "srd521:magic-initiate-druid",
    name: "Iniciado en la magia (Druida)",
    category: "origin",
    description:
      "Aprendes dos trucos y un conjuro de nivel 1 de la lista del druida. Puedes lanzar ese conjuro una vez por descanso largo sin gastar espacio.",
    text: "Dote de origen\n\nObtienes los siguientes beneficios.\n\n**Dos trucos.** Aprendes dos trucos de tu elección de la lista de conjuros de druida. Inteligencia, Sabiduría o Carisma es tu aptitud mágica para los conjuros de esta dote (elígela cuando escojas la dote).\n\n**Conjuro de nivel 1.** Elige un conjuro de nivel 1 de la misma lista que elegiste para los trucos de esta dote. Siempre tienes ese conjuro preparado. Puedes lanzarlo una vez sin gastar un espacio de conjuro, y recuperas la capacidad de lanzarlo así cuando terminas un descanso largo. También puedes lanzar el conjuro usando cualquier espacio de conjuro que tengas.\n\n**Cambio de conjuro.** Cada vez que subes de nivel, puedes sustituir uno de los conjuros que elegiste para esta dote por otro conjuro del mismo nivel de la lista elegida.\n\n**Repetible.** Puedes escoger esta dote más de una vez, pero debes elegir una lista de conjuros distinta cada vez.",
    effects: [],
  },
  {
    ...SRD521,
    id: "srd521:magic-initiate-wizard",
    name: "Iniciado en la magia (Mago)",
    category: "origin",
    description:
      "Aprendes dos trucos y un conjuro de nivel 1 de la lista del mago. Puedes lanzar ese conjuro una vez por descanso largo sin gastar espacio.",
    text: "Dote de origen\n\nObtienes los siguientes beneficios.\n\n**Dos trucos.** Aprendes dos trucos de tu elección de la lista de conjuros de mago. Inteligencia, Sabiduría o Carisma es tu aptitud mágica para los conjuros de esta dote (elígela cuando escojas la dote).\n\n**Conjuro de nivel 1.** Elige un conjuro de nivel 1 de la misma lista que elegiste para los trucos de esta dote. Siempre tienes ese conjuro preparado. Puedes lanzarlo una vez sin gastar un espacio de conjuro, y recuperas la capacidad de lanzarlo así cuando terminas un descanso largo. También puedes lanzar el conjuro usando cualquier espacio de conjuro que tengas.\n\n**Cambio de conjuro.** Cada vez que subes de nivel, puedes sustituir uno de los conjuros que elegiste para esta dote por otro conjuro del mismo nivel de la lista elegida.\n\n**Repetible.** Puedes escoger esta dote más de una vez, pero debes elegir una lista de conjuros distinta cada vez.",
    effects: [],
  },
  {
    ...SRD521,
    id: "srd521:savage-attacker",
    name: "Atacante salvaje",
    category: "origin",
    description:
      "Una vez por turno, al impactar con un arma, puedes tirar dos veces sus dados de daño y quedarte con el resultado que prefieras.",
    text: "Dote de origen\n\nTe has entrenado para asestar golpes especialmente dañinos. Una vez por turno, cuando impactas a un objetivo con un arma, puedes tirar dos veces los dados de daño del arma y usar cualquiera de las dos tiradas contra el objetivo.",
    effects: [],
  },
  {
    ...SRD521,
    id: "srd521:skilled",
    name: "Habilidoso",
    category: "origin",
    description: "Obtienes competencia en tres habilidades o herramientas a tu elección. Márcalas en Atributos.",
    text: "Dote de origen\n\nObtienes competencia en cualquier combinación de tres habilidades o herramientas de tu elección.\n\n**Repetible.** Puedes escoger esta dote más de una vez.",
    effects: [],
  },
  {
    ...SRD521,
    id: "srd521:ability-score-improvement",
    name: "Mejora de característica",
    category: "general",
    description: "Aumenta una característica en 2, o dos características en 1. Ninguna puede pasar de 20.",
    text: "Dote general (requisito: nivel 4 o más)\n\nAumenta en 2 una puntuación de característica de tu elección, o aumenta en 1 dos puntuaciones de característica de tu elección. Esta dote no puede aumentar una puntuación de característica por encima de 20.\n\n**Repetible.** Puedes escoger esta dote más de una vez.",
    effects: [],
  },
  {
    ...SRD521,
    id: "srd521:grappler",
    name: "Apresador",
    category: "general",
    description:
      "+1 a Fuerza o Destreza. Puedes golpear y agarrar con el mismo ataque, y tienes ventaja al atacar a quien agarras.",
    text: "Dote general (requisito: nivel 4 o más; Fuerza o Destreza 13 o más)\n\nObtienes los siguientes beneficios.\n\n**Aumento de característica.** Aumenta en 1 tu Fuerza o tu Destreza, hasta un máximo de 20.\n\n**Golpear y agarrar.** Cuando impactas a una criatura con un ataque sin armas como parte de la acción de Atacar en tu turno, puedes usar a la vez la opción de daño y la de agarrar. Solo puedes usar este beneficio una vez por turno.\n\n**Ventaja al atacar.** Tienes ventaja en las tiradas de ataque contra una criatura agarrada por ti.\n\n**Luchador rápido.** No tienes que gastar movimiento adicional para mover a una criatura agarrada por ti si es de tu tamaño o más pequeña.",
    effects: [],
  },
  {
    ...SRD521,
    id: "srd521:fighting-style-archery",
    name: "Estilo de combate: Tiro con arco",
    category: "fightingStyle",
    description: "+2 a las tiradas de ataque con armas a distancia.",
    text: "Dote de estilo de combate (requisito: rasgo Estilo de combate)\n\nObtienes un bonificador de +2 a las tiradas de ataque que hagas con armas a distancia.",
    effects: [],
  },
  {
    ...SRD521,
    id: "srd521:fighting-style-defense",
    name: "Estilo de combate: Defensa",
    category: "fightingStyle",
    description: "+1 a la CA mientras llevas armadura ligera, intermedia o pesada.",
    text: "Dote de estilo de combate (requisito: rasgo Estilo de combate)\n\nMientras llevas puesta una armadura ligera, intermedia o pesada, obtienes un bonificador de +1 a la clase de armadura.",
    effects: [plusOneAc],
  },
  {
    ...SRD521,
    id: "srd521:fighting-style-great-weapon",
    name: "Estilo de combate: Combate con armas a dos manos",
    category: "fightingStyle",
    description: "Con armas a dos manos o versátiles a dos manos, los dados de daño que saquen 1 o 2 cuentan como 3.",
    text: "Dote de estilo de combate (requisito: rasgo Estilo de combate)\n\nCuando tiras el daño de un ataque que haces con un arma cuerpo a cuerpo que empuñas con las dos manos, puedes tratar cualquier 1 o 2 en un dado de daño como un 3. El arma debe tener la propiedad a dos manos o versátil para obtener este beneficio.",
    effects: [],
  },
  {
    ...SRD521,
    id: "srd521:fighting-style-two-weapon",
    name: "Estilo de combate: Combate con dos armas",
    category: "fightingStyle",
    description: "Sumas tu modificador de característica al daño del ataque adicional con la segunda arma.",
    text: "Dote de estilo de combate (requisito: rasgo Estilo de combate)\n\nCuando haces un ataque adicional por usar un arma con la propiedad ligera, puedes sumar tu modificador por característica al daño de ese ataque si no lo estás sumando ya.",
    effects: [],
  },
  {
    ...SRD521,
    id: "srd521:boon-of-combat-prowess",
    name: "Don de destreza en combate",
    category: "epic",
    description:
      "Don épico (nivel 19). Una vez por ronda, puedes convertir un ataque fallido en impacto. +1 a una característica (máximo 30).",
    text: "Don épico (requisito: nivel 19 o más)\n\nObtienes los siguientes beneficios.\n\n**Aumento de característica.** Aumenta en 1 una puntuación de característica de tu elección, hasta un máximo de 30.\n\n**Puntería sin igual.** Cuando fallas una tirada de ataque, puedes impactar en su lugar. Una vez que usas este beneficio, no puedes volver a usarlo hasta el comienzo de tu siguiente turno.",
    effects: [],
  },
  {
    ...SRD521,
    id: "srd521:boon-of-dimensional-travel",
    name: "Don del viaje dimensional",
    category: "epic",
    description:
      "Don épico (nivel 19). Después de atacar o lanzar un conjuro, puedes teletransportarte una distancia corta. +1 a una característica (máximo 30).",
    text: "Don épico (requisito: nivel 19 o más)\n\nObtienes los siguientes beneficios.\n\n**Aumento de característica.** Aumenta en 1 una puntuación de característica de tu elección, hasta un máximo de 30.\n\n**Pasos parpadeantes.** Inmediatamente después de realizar la acción de Atacar o la acción de Magia, puedes teletransportarte hasta 9 m a un espacio desocupado que puedas ver.",
    effects: [],
  },
  {
    ...SRD521,
    id: "srd521:boon-of-fate",
    name: "Don del destino",
    category: "epic",
    description:
      "Don épico (nivel 19). Puedes alterar con 2d4 una prueba d20 de una criatura cercana. +1 a una característica (máximo 30).",
    text: "Don épico (requisito: nivel 19 o más)\n\nObtienes los siguientes beneficios.\n\n**Aumento de característica.** Aumenta en 1 una puntuación de característica de tu elección, hasta un máximo de 30.\n\n**Mejorar el destino.** Cuando tú u otra criatura que esté a 18 m o menos de ti tiene éxito o falla en una prueba d20, puedes tirar 2d4 y aplicar el total como bonificador o penalizador a la tirada de d20. Una vez que usas este beneficio, no puedes volver a usarlo hasta que tires iniciativa o termines un descanso corto o largo.",
    effects: [],
  },
  {
    ...SRD521,
    id: "srd521:boon-of-irresistible-offense",
    name: "Don de ofensiva irresistible",
    category: "epic",
    description:
      "Don épico (nivel 19). Tu daño contundente, perforante y cortante ignora la resistencia. +1 a Fuerza o Destreza (máximo 30).",
    text: "Don épico (requisito: nivel 19 o más)\n\nObtienes los siguientes beneficios.\n\n**Aumento de característica.** Aumenta en 1 tu Fuerza o tu Destreza, hasta un máximo de 30.\n\n**Superar defensas.** El daño contundente, perforante y cortante que causas siempre ignora la resistencia.\n\n**Golpe abrumador.** Cuando sacas un 20 en el d20 de una tirada de ataque, puedes causar al objetivo daño adicional igual a la puntuación de característica que aumentó esta dote. El daño adicional es del mismo tipo que el del ataque.",
    effects: [],
  },
  {
    ...SRD521,
    id: "srd521:boon-of-spell-recall",
    name: "Don de recordar conjuros",
    category: "epic",
    description:
      "Don épico (nivel 19). Al lanzar con un espacio de nivel 1 a 4, tira 1d4: si sale el nivel del espacio, no lo gastas. +1 a Inteligencia, Sabiduría o Carisma (máximo 30).",
    text: "Don épico (requisito: nivel 19 o más; rasgo Lanzamiento de conjuros)\n\nObtienes los siguientes beneficios.\n\n**Aumento de característica.** Aumenta en 1 tu Inteligencia, tu Sabiduría o tu Carisma, hasta un máximo de 30.\n\n**Lanzamiento gratuito.** Cada vez que lanzas un conjuro con un espacio de conjuro de nivel 1 a 4, tira 1d4. Si el número que sacas es igual al nivel del espacio, el espacio no se gasta.",
    effects: [],
  },
  {
    ...SRD521,
    id: "srd521:boon-of-the-night-spirit",
    name: "Don del espíritu nocturno",
    category: "epic",
    description:
      "Don épico (nivel 19). En luz tenue u oscuridad puedes volverte invisible y resistes casi todo el daño. +1 a una característica (máximo 30).",
    text: "Don épico (requisito: nivel 19 o más)\n\nObtienes los siguientes beneficios.\n\n**Aumento de característica.** Aumenta en 1 una puntuación de característica de tu elección, hasta un máximo de 30.\n\n**Fundirse con las sombras.** Mientras estás en luz tenue u oscuridad, puedes darte el estado invisible como acción adicional. El estado termina inmediatamente después de que realices una acción, una acción adicional o una reacción.\n\n**Forma sombría.** Mientras estás en luz tenue u oscuridad, tienes resistencia a todo el daño excepto el psíquico y el radiante.",
    effects: [],
  },
  {
    ...SRD521,
    id: "srd521:boon-of-truesight",
    name: "Don de visión verdadera",
    category: "epic",
    description:
      "Don épico (nivel 19). Obtienes visión verdadera a corta distancia. +1 a una característica (máximo 30).",
    text: "Don épico (requisito: nivel 19 o más)\n\nObtienes los siguientes beneficios.\n\n**Aumento de característica.** Aumenta en 1 una puntuación de característica de tu elección, hasta un máximo de 30.\n\n**Visión verdadera.** Tienes visión verdadera con un alcance de 18 m.",
    effects: [],
  },
];
