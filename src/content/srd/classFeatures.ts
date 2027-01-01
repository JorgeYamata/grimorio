import type { ConditionId } from "../../rules/core/conditions";
import type { Ability, Edition } from "../../models/character";

// Rasgos de clase por nivel (SRD 5.1 para 2014 y SRD 5.2.1 para 2024).
// Los textos son resúmenes de las reglas, no el texto completo del SRD.

export interface ClassFeature {
  level: number;
  name: string;
  summary: string;
  subclass?: boolean; // true = aquí la subclase da un rasgo (depende de cuál elegiste)
}

// Cómo se recupera un recurso:
// long = descanso largo · short = descanso corto o largo · shortOne = el corto recupera 1, el largo todos.
export type Recharge = "long" | "short" | "shortOne";

// Cuántos usos tiene un recurso según el nivel de la clase.
export type UsesRule =
  | { kind: "table"; table: [level: number, uses: number][] } // a partir de cada nivel, tantos usos
  | { kind: "perLevel"; from: number; times?: number } // igual al nivel (× times) desde cierto nivel
  | { kind: "ability"; ability: Ability; plus?: number; min?: number; from?: number } // modificador (+ plus)
  | { kind: "proficiency" }; // igual al bonificador por competencia (subclases del asistente)

// Botón para usar un recurso: gasta un uso y, si tiene dados o salvación, los muestra o los tira.
export interface ResourceAction {
  label: string;
  minLevel?: number; // nivel de clase desde el que existe la opción
  dice?: [level: number, dice: string][]; // dados según el nivel de clase
  bonus?: "spellAbility" | "classLevel" | Ability; // lo que se suma a los dados
  kind?: "healing" | "damage" | "healingOrDamage" | "die"; // die = se entrega el dado sin tirarlo
  // turnUndead = suma Abrasar/Destruir muertos vivientes · sacredWeapon = activa Arma sagrada (devoción)
  special?: "turnUndead" | "sacredWeapon";
  save?: { ability: Ability; dc: "spellAbility" | Ability }; // el objetivo se salva contra 8 + competencia + esto
  conditions?: ConditionId[]; // estados que le quedan al objetivo si falla la salvación
  halfOnSave?: boolean; // si hace daño: la mitad si supera la salvación
  onSaveNote?: string; // qué pasa si la criatura supera la salvación (se muestra con el resultado)
  // Cuándo se quitan solos los estados: al empezar o terminar tu turno, tantas rondas después.
  duration?: { at: "start" | "end"; rounds: number };
  note?: string;
}

export interface ResourceDefinition {
  id: string;
  name: string;
  recharge: Recharge;
  uses: UsesRule;
  shortFrom?: number; // desde este nivel también se recupera con descanso corto (Fuente de inspiración)
  note?: string;
  actions?: ResourceAction[]; // sin acciones = un botón "Usar"
}

export interface ClassProgression {
  classId: string;
  edition: Edition;
  features: ClassFeature[];
  resources: ResourceDefinition[];
}

const f = (level: number, name: string, summary: string): ClassFeature => ({ level, name, summary });

// Niveles en que la subclase da rasgos.
const subclassAt = (...levels: number[]): ClassFeature[] =>
  levels.map((level, index) => ({
    level,
    name: index === 0 ? "Subclase" : "Rasgo de subclase",
    summary: index === 0 ? "Eliges tu subclase y obtienes sus primeros rasgos." : "Tu subclase te da un rasgo nuevo.",
    subclass: true,
  }));

const table = (...rows: [number, number][]): UsesRule => ({ kind: "table", table: rows });

const EPIC_BOON = f(19, "Don épico", "Obtienes una dote de Don épico u otra dote para la que cumplas los requisitos.");
const WEAPON_MASTERY = f(
  1,
  "Maestría con armas",
  "Usas las propiedades de maestría de algunas armas con las que eres competente.",
);

const PROGRESSIONS: ClassProgression[] = [
  // ---------------- Bárbaro ----------------
  {
    classId: "barbarian",
    edition: "2014",
    features: [
      f(
        1,
        "Furia",
        "Acción adicional: ventaja en pruebas y salvaciones de FUE, daño extra con ataques de FUE y resistencia al daño contundente, cortante y perforante. Dura 1 minuto.",
      ),
      f(1, "Defensa sin armadura", "Sin armadura, tu CA es 10 + DES + CON. Puedes usar escudo."),
      f(
        2,
        "Ataque temerario",
        "Tu primer ataque del turno con FUE tiene ventaja, pero los ataques contra ti también hasta tu siguiente turno.",
      ),
      f(2, "Sentido del peligro", "Ventaja en salvaciones de DES contra efectos que puedas ver."),
      f(5, "Ataque adicional", "Atacas dos veces cuando usas la acción de Atacar."),
      f(5, "Movimiento rápido", "+10 pies de velocidad sin armadura pesada."),
      f(7, "Instinto salvaje", "Ventaja en iniciativa; si te sorprenden, puedes actuar si entras en furia."),
      f(
        9,
        "Crítico brutal",
        "Tiras un dado de daño extra del arma en los críticos cuerpo a cuerpo (2 dados en nivel 13, 3 en nivel 17).",
      ),
      f(11, "Furia implacable", "Si caes a 0 PG en furia, una salvación de CON (CD 10, +5 cada vez) te deja con 1 PG."),
      f(15, "Furia persistente", "Tu furia solo termina antes de tiempo si caes inconsciente o decides terminarla."),
      f(18, "Fuerza indomable", "Si tu prueba de FUE da menos que tu puntuación de FUE, usas la puntuación."),
      f(20, "Campeón primitivo", "Tu FUE y tu CON suben 4, hasta un máximo de 24."),
      ...subclassAt(3, 6, 10, 14),
    ],
    resources: [
      {
        id: "rage",
        name: "Furia",
        recharge: "long",
        uses: table([1, 2], [3, 3], [6, 4], [12, 5], [17, 6]),
        note: "Daño de furia +2 (+3 en nivel 9, +4 en 16). En nivel 20, ilimitada.",
        actions: [{ label: "Entrar en furia" }],
      },
    ],
  },
  {
    classId: "barbarian",
    edition: "2024",
    features: [
      f(
        1,
        "Furia",
        "Acción adicional: resistencia al daño contundente, cortante y perforante, daño extra con FUE y ventaja en pruebas y salvaciones de FUE. Dura hasta 10 minutos si la mantienes.",
      ),
      f(1, "Defensa sin armadura", "Sin armadura, tu CA es 10 + DES + CON. Puedes usar escudo."),
      WEAPON_MASTERY,
      f(2, "Sentido del peligro", "Ventaja en salvaciones de DES si no estás incapacitado."),
      f(
        2,
        "Ataque temerario",
        "Tu primer ataque del turno con FUE tiene ventaja, pero los ataques contra ti también hasta tu siguiente turno.",
      ),
      f(
        3,
        "Conocimiento primitivo",
        "Ganas una habilidad más; en furia puedes usar FUE en algunas pruebas de habilidad.",
      ),
      f(5, "Ataque adicional", "Atacas dos veces cuando usas la acción de Atacar."),
      f(5, "Movimiento rápido", "+10 pies de velocidad sin armadura pesada."),
      f(7, "Instinto salvaje", "Ventaja en las tiradas de iniciativa."),
      f(7, "Salto instintivo", "Al entrar en furia puedes moverte la mitad de tu velocidad."),
      f(
        9,
        "Golpe brutal",
        "Al atacar temerariamente, renuncias a la ventaja en un ataque para sumar 1d10 de daño y un efecto extra.",
      ),
      f(
        11,
        "Furia implacable",
        "Si caes a 0 PG en furia, una salvación de CON (CD 10, +5 cada vez) te deja con PG iguales al doble de tu nivel.",
      ),
      f(13, "Golpe brutal mejorado", "Tu Golpe brutal gana nuevos efectos."),
      f(
        15,
        "Furia persistente",
        "Al tirar iniciativa recuperas todos los usos de furia si no te quedaban; tu furia dura sin mantenerla.",
      ),
      f(17, "Golpe brutal mejorado", "El daño extra de Golpe brutal sube a 2d10 y puedes aplicar dos efectos."),
      f(
        18,
        "Poder indomable",
        "Si tu prueba o salvación de FUE da menos que tu puntuación de FUE, usas la puntuación.",
      ),
      EPIC_BOON,
      f(20, "Campeón primitivo", "Tu FUE y tu CON suben 4, hasta un máximo de 25."),
      ...subclassAt(3, 6, 10, 14),
    ],
    resources: [
      {
        id: "rage",
        name: "Furia",
        recharge: "shortOne",
        uses: table([1, 2], [3, 3], [6, 4], [12, 5], [17, 6]),
        note: "Daño de furia +2 (+3 en nivel 9, +4 en 16).",
        actions: [{ label: "Entrar en furia" }],
      },
    ],
  },

  // ---------------- Bardo ----------------
  {
    classId: "bard",
    edition: "2014",
    features: [
      f(1, "Lanzamiento de conjuros", "Lanzas conjuros de bardo con CAR."),
      f(
        1,
        "Inspiración bárdica",
        "Acción adicional: una criatura gana un dado (d6; d8 en nivel 5, d10 en 10, d12 en 15) para sumar a una prueba, ataque o salvación.",
      ),
      f(
        2,
        "Polifacético",
        "Sumas la mitad de tu competencia a las pruebas de característica en que no seas competente.",
      ),
      f(
        2,
        "Canción de descanso",
        "En un descanso corto, los aliados que gasten dados de golpe recuperan 1d6 PG extra (más en niveles altos).",
      ),
      f(3, "Pericia", "Duplicas la competencia en dos habilidades (dos más en nivel 10)."),
      f(5, "Fuente de inspiración", "Recuperas la Inspiración bárdica también con un descanso corto."),
      f(
        6,
        "Contraencantamiento",
        "Acción: tú y tus aliados cercanos tienen ventaja contra quedar asustados o hechizados.",
      ),
      f(10, "Secretos mágicos", "Aprendes dos conjuros de cualquier clase (dos más en niveles 14 y 18)."),
      f(20, "Inspiración superior", "Si al tirar iniciativa no te queda Inspiración bárdica, recuperas un uso."),
      ...subclassAt(3, 6, 14),
    ],
    resources: [
      {
        id: "inspiration",
        name: "Inspiración bárdica",
        recharge: "long",
        shortFrom: 5,
        uses: { kind: "ability", ability: "cha", min: 1 },
        actions: [
          {
            label: "Dar inspiración",
            kind: "die",
            dice: [
              [1, "1d6"],
              [5, "1d8"],
              [10, "1d10"],
              [15, "1d12"],
            ],
          },
        ],
      },
    ],
  },
  {
    classId: "bard",
    edition: "2024",
    features: [
      f(1, "Lanzamiento de conjuros", "Lanzas conjuros de bardo con CAR."),
      f(
        1,
        "Inspiración bárdica",
        "Acción adicional: una criatura gana un dado (d6; d8 en nivel 5, d10 en 10, d12 en 15) para sumar a una prueba d20 que falle.",
      ),
      f(2, "Pericia", "Duplicas la competencia en dos habilidades."),
      f(
        2,
        "Polifacético",
        "Sumas la mitad de tu competencia a las pruebas de característica en que no seas competente.",
      ),
      f(
        5,
        "Fuente de inspiración",
        "Recuperas la Inspiración bárdica con un descanso corto, y puedes gastar un espacio para recuperar un uso.",
      ),
      f(
        7,
        "Contraencantamiento",
        "Reacción: un aliado que falle una salvación contra asustado o hechizado puede repetirla con ventaja.",
      ),
      f(9, "Pericia", "Duplicas la competencia en dos habilidades más."),
      f(10, "Secretos mágicos", "Puedes preparar conjuros de las listas de bardo, clérigo, druida y mago."),
      f(
        18,
        "Inspiración superior",
        "Al tirar iniciativa, recuperas usos de Inspiración bárdica hasta tener al menos 2.",
      ),
      EPIC_BOON,
      f(
        20,
        "Palabras de creación",
        "Siempre tienes preparados Palabra de poder: sanar y Palabra de poder: matar, y afectan a una segunda criatura.",
      ),
      ...subclassAt(3, 6, 14),
    ],
    resources: [
      {
        id: "inspiration",
        name: "Inspiración bárdica",
        recharge: "long",
        shortFrom: 5,
        uses: { kind: "ability", ability: "cha", min: 1 },
        actions: [
          {
            label: "Dar inspiración",
            kind: "die",
            dice: [
              [1, "1d6"],
              [5, "1d8"],
              [10, "1d10"],
              [15, "1d12"],
            ],
          },
        ],
      },
    ],
  },

  // ---------------- Clérigo ----------------
  {
    classId: "cleric",
    edition: "2014",
    features: [
      f(1, "Lanzamiento de conjuros", "Lanzas conjuros de clérigo con SAB y preparas los que quieras de tu lista."),
      f(
        2,
        "Canalizar divinidad",
        "Usas energía divina para efectos especiales, como Expulsar muertos vivientes y el de tu dominio.",
      ),
      f(
        2,
        "Expulsar muertos vivientes",
        "Los muertos vivientes que te vean u oigan hacen una salvación de SAB o huyen durante 1 minuto.",
      ),
      f(
        5,
        "Destruir muertos vivientes",
        "Los muertos vivientes de VD bajo que fallen la salvación de Expulsar son destruidos (el VD sube en niveles 8, 11, 14 y 17).",
      ),
      f(
        10,
        "Intervención divina",
        "Pides ayuda a tu deidad: si sacas en un d100 tu nivel o menos, interviene. Una vez por semana si funciona.",
      ),
      f(20, "Intervención divina mejorada", "Tu Intervención divina funciona siempre."),
      ...subclassAt(1, 2, 6, 8, 17),
    ],
    resources: [
      {
        id: "channel",
        name: "Canalizar divinidad",
        recharge: "short",
        uses: table([2, 1], [6, 2], [18, 3]),
        actions: [
          { label: "Expulsar muertos vivientes", save: { ability: "wis", dc: "spellAbility" }, special: "turnUndead" },
          { label: "Opción de mi dominio" },
        ],
      },
    ],
  },
  {
    classId: "cleric",
    edition: "2024",
    features: [
      f(1, "Lanzamiento de conjuros", "Lanzas conjuros de clérigo con SAB."),
      f(
        1,
        "Orden divina",
        "Eliges Protector (armadura pesada y armas marciales) o Taumaturgo (un truco extra y bono a Arcanos o Religión).",
      ),
      f(
        2,
        "Canalizar divinidad",
        "Usas energía divina: Chispa divina (cura o daña) y Expulsar muertos vivientes, más los de tu subclase.",
      ),
      f(5, "Abrasar muertos vivientes", "Al expulsar muertos vivientes, los que fallen sufren daño radiante."),
      f(
        7,
        "Golpes bendecidos",
        "Eliges Golpe divino (1d8 extra con armas) o Lanzamiento potente (sumas SAB al daño de tus trucos).",
      ),
      f(
        10,
        "Intervención divina",
        "Una vez por descanso largo, lanzas sin espacio cualquier conjuro de clérigo de nivel 5 o menor.",
      ),
      f(14, "Golpes bendecidos mejorados", "Tu opción de Golpes bendecidos se vuelve más poderosa."),
      EPIC_BOON,
      f(
        20,
        "Intervención divina mayor",
        "Tu Intervención divina puede lanzar Deseo (después necesitas 2d4 descansos largos para volver a usarla).",
      ),
      ...subclassAt(3, 6, 17),
    ],
    resources: [
      {
        id: "channel",
        name: "Canalizar divinidad",
        recharge: "shortOne",
        uses: table([2, 2], [6, 3], [18, 4]),
        actions: [
          {
            label: "Chispa divina",
            kind: "healingOrDamage",
            dice: [
              [1, "1d8"],
              [7, "2d8"],
              [13, "3d8"],
              [18, "4d8"],
            ],
            bonus: "spellAbility",
            save: { ability: "con", dc: "spellAbility" },
            halfOnSave: true,
            note: "Cura a una criatura, o le hace daño radiante o necrótico (mitad si supera la salvación).",
          },
          {
            label: "Expulsar muertos vivientes",
            save: { ability: "wis", dc: "spellAbility" },
            special: "turnUndead",
            conditions: ["frightened", "incapacitated"],
            duration: { at: "start", rounds: 10 },
          },
          { label: "Opción de mi subclase" },
        ],
      },
      { id: "intervention", name: "Intervención divina", recharge: "long", uses: table([10, 1]) },
    ],
  },

  // ---------------- Druida ----------------
  {
    classId: "druid",
    edition: "2014",
    features: [
      f(1, "Druídico", "Conoces el idioma secreto de los druidas."),
      f(1, "Lanzamiento de conjuros", "Lanzas conjuros de druida con SAB y preparas los que quieras de tu lista."),
      f(
        2,
        "Forma salvaje",
        "Acción: te transformas en una bestia que hayas visto (VD máximo 1/4, sin nado ni vuelo; mejora en niveles 4 y 8).",
      ),
      f(18, "Cuerpo atemporal", "Envejeces 1 año por cada 10."),
      f(18, "Conjuros bestiales", "Puedes lanzar conjuros en Forma salvaje."),
      f(20, "Archidruida", "Usos ilimitados de Forma salvaje e ignoras componentes verbales y somáticos sin coste."),
      ...subclassAt(2, 6, 10, 14),
    ],
    resources: [{ id: "wildShape", name: "Forma salvaje", recharge: "short", uses: table([2, 2]) }],
  },
  {
    classId: "druid",
    edition: "2024",
    features: [
      f(1, "Lanzamiento de conjuros", "Lanzas conjuros de druida con SAB."),
      f(1, "Druídico", "Conoces el idioma secreto de los druidas y siempre tienes preparado Hablar con los animales."),
      f(
        1,
        "Orden primigenia",
        "Eliges Mago (un truco extra y bono a Arcanos o Naturaleza) o Guardián (armas marciales y armadura media).",
      ),
      f(
        2,
        "Forma salvaje",
        "Acción adicional: te transformas en una bestia que conozcas (mejoran el VD y las formas en niveles 4 y 8).",
      ),
      f(
        2,
        "Compañero salvaje",
        "Gastas un espacio o un uso de Forma salvaje para lanzar Encontrar familiar sin componentes.",
      ),
      f(
        5,
        "Resurgimiento salvaje",
        "Si no te queda Forma salvaje, gastas un espacio para recuperar un uso, y viceversa una vez por descanso largo.",
      ),
      f(
        7,
        "Furia elemental",
        "Eliges Lanzamiento potente (sumas SAB al daño de tus trucos) o Golpe primigenio (1d8 elemental con armas o en Forma salvaje).",
      ),
      f(15, "Furia elemental mejorada", "Tu opción de Furia elemental se vuelve más poderosa."),
      f(18, "Conjuros bestiales", "Puedes lanzar conjuros en Forma salvaje."),
      EPIC_BOON,
      f(
        20,
        "Archidruida",
        "Al tirar iniciativa recuperas un uso de Forma salvaje si no te quedan, y puedes convertir usos en espacios.",
      ),
      ...subclassAt(3, 6, 10, 14),
    ],
    resources: [{ id: "wildShape", name: "Forma salvaje", recharge: "shortOne", uses: table([2, 2], [6, 3], [17, 4]) }],
  },

  // ---------------- Guerrero ----------------
  {
    classId: "fighter",
    edition: "2014",
    features: [
      f(1, "Estilo de combate", "Eliges un estilo de combate (Defensa, Duelo, Tiro con arco…)."),
      f(1, "Tomar aliento", "Acción adicional: recuperas 1d10 + tu nivel de guerrero en PG."),
      f(2, "Oleada de acción", "En tu turno, haces una acción adicional además de la normal."),
      f(5, "Ataque adicional", "Atacas dos veces con la acción de Atacar (tres en nivel 11, cuatro en nivel 20)."),
      f(9, "Indomable", "Repites una salvación fallida y usas el nuevo resultado."),
      ...subclassAt(3, 7, 10, 15, 18),
    ],
    resources: [
      {
        id: "secondWind",
        name: "Tomar aliento",
        recharge: "short",
        uses: table([1, 1]),
        actions: [{ label: "Tomar aliento", kind: "healing", dice: [[1, "1d10"]], bonus: "classLevel" }],
      },
      { id: "actionSurge", name: "Oleada de acción", recharge: "short", uses: table([2, 1], [17, 2]) },
      { id: "indomitable", name: "Indomable", recharge: "long", uses: table([9, 1], [13, 2], [17, 3]) },
    ],
  },
  {
    classId: "fighter",
    edition: "2024",
    features: [
      f(1, "Estilo de combate", "Obtienes una dote de Estilo de combate."),
      f(1, "Tomar aliento", "Acción adicional: recuperas 1d10 + tu nivel de guerrero en PG."),
      WEAPON_MASTERY,
      f(2, "Oleada de acción", "En tu turno, haces una acción adicional además de la normal (no la de Magia)."),
      f(2, "Mente táctica", "Si fallas una prueba de característica, gastas un uso de Tomar aliento para sumar 1d10."),
      f(5, "Ataque adicional", "Atacas dos veces cuando usas la acción de Atacar."),
      f(
        5,
        "Cambio táctico",
        "Al usar Tomar aliento, te mueves la mitad de tu velocidad sin provocar ataques de oportunidad.",
      ),
      f(9, "Indomable", "Repites una salvación fallida sumando tu nivel de guerrero."),
      f(9, "Maestro táctico", "Al atacar, puedes cambiar la maestría del arma por Empujar, Socavar o Ralentizar."),
      f(11, "Dos ataques adicionales", "Atacas tres veces cuando usas la acción de Atacar."),
      f(
        13,
        "Ataques estudiados",
        "Si fallas un ataque contra una criatura, tienes ventaja en el siguiente contra ella.",
      ),
      EPIC_BOON,
      f(20, "Tres ataques adicionales", "Atacas cuatro veces cuando usas la acción de Atacar."),
      ...subclassAt(3, 7, 10, 15, 18),
    ],
    resources: [
      {
        id: "secondWind",
        name: "Tomar aliento",
        recharge: "shortOne",
        uses: table([1, 2], [4, 3], [10, 4]),
        actions: [{ label: "Tomar aliento", kind: "healing", dice: [[1, "1d10"]], bonus: "classLevel" }],
      },
      { id: "actionSurge", name: "Oleada de acción", recharge: "short", uses: table([2, 1], [17, 2]) },
      { id: "indomitable", name: "Indomable", recharge: "long", uses: table([9, 1], [13, 2], [17, 3]) },
    ],
  },

  // ---------------- Monje ----------------
  {
    classId: "monk",
    edition: "2014",
    features: [
      f(1, "Defensa sin armadura", "Sin armadura ni escudo, tu CA es 10 + DES + SAB."),
      f(
        1,
        "Artes marciales",
        "Usas DES con golpes sin armas y armas de monje, el dado de artes marciales (d4; d6 en 5, d8 en 11, d10 en 17) y un golpe extra como acción adicional.",
      ),
      f(2, "Ki", "Tienes puntos de ki para Ráfaga de golpes, Defensa paciente y Paso del viento."),
      f(2, "Movimiento sin armadura", "Tu velocidad sube sin armadura ni escudo (+10 pies, más en niveles altos)."),
      f(3, "Desviar proyectiles", "Reacción: reduces el daño de un ataque a distancia y quizá lo devuelves."),
      f(4, "Caída lenta", "Reacción: reduces el daño por caída en 5 × tu nivel de monje."),
      f(5, "Ataque adicional", "Atacas dos veces cuando usas la acción de Atacar."),
      f(
        5,
        "Golpe aturdidor",
        "Gastas 1 ki al impactar: el objetivo hace una salvación de CON o queda aturdido hasta tu siguiente turno.",
      ),
      f(6, "Golpes potenciados por ki", "Tus golpes sin armas cuentan como mágicos."),
      f(7, "Evasión", "Si superas una salvación de DES para mitad de daño, no sufres daño; si fallas, la mitad."),
      f(7, "Mente tranquila", "Acción: terminas un efecto de hechizado o asustado sobre ti."),
      f(10, "Pureza corporal", "Eres inmune a enfermedades y veneno."),
      f(13, "Lengua del sol y la luna", "Entiendes todos los idiomas hablados y todos te entienden."),
      f(14, "Alma de diamante", "Competencia en todas las salvaciones; gastas 1 ki para repetir una fallida."),
      f(15, "Cuerpo atemporal", "No sufres los efectos de la vejez y no necesitas comer ni beber."),
      f(18, "Cuerpo vacío", "Gastas ki para volverte invisible o lanzar Proyección astral."),
      f(20, "Perfección", "Si al tirar iniciativa no te queda ki, recuperas 4 puntos."),
      ...subclassAt(3, 6, 11, 17),
    ],
    resources: [
      {
        id: "ki",
        name: "Puntos de ki",
        recharge: "short",
        uses: { kind: "perLevel", from: 2 },
        actions: [
          { label: "Ráfaga de golpes" },
          { label: "Defensa paciente" },
          { label: "Paso del viento" },
          {
            label: "Golpe aturdidor",
            minLevel: 5,
            save: { ability: "con", dc: "wis" },
            conditions: ["stunned"],
            duration: { at: "end", rounds: 1 },
          },
        ],
      },
    ],
  },
  {
    classId: "monk",
    edition: "2024",
    features: [
      f(
        1,
        "Artes marciales",
        "Usas DES con golpes sin armas y armas de monje, el dado de artes marciales (d6; d8 en 5, d10 en 11, d12 en 17) y un golpe extra como acción adicional.",
      ),
      f(1, "Defensa sin armadura", "Sin armadura ni escudo, tu CA es 10 + DES + SAB."),
      f(
        2,
        "Concentración del monje",
        "Tienes puntos de concentración para Ráfaga de golpes, Defensa paciente y Paso del viento.",
      ),
      f(2, "Movimiento sin armadura", "Tu velocidad sube sin armadura ni escudo (+10 pies, más en niveles altos)."),
      f(
        2,
        "Metabolismo extraordinario",
        "Al tirar iniciativa recuperas todos tus puntos de concentración y PG (una vez por descanso largo).",
      ),
      f(3, "Desviar ataques", "Reacción: reduces el daño de un ataque que te impacte y quizá lo rediriges."),
      f(4, "Caída lenta", "Reacción: reduces el daño por caída en 5 × tu nivel de monje."),
      f(5, "Ataque adicional", "Atacas dos veces cuando usas la acción de Atacar."),
      f(5, "Golpe aturdidor", "Una vez por turno gastas 1 punto al impactar: salvación de CON o queda aturdido."),
      f(6, "Golpes potenciados", "Tus golpes sin armas pueden hacer daño de fuerza."),
      f(7, "Evasión", "Si superas una salvación de DES para mitad de daño, no sufres daño; si fallas, la mitad."),
      f(9, "Movimiento acrobático", "Puedes moverte por superficies verticales y sobre líquidos."),
      f(10, "Concentración mejorada", "Ráfaga de golpes, Defensa paciente y Paso del viento mejoran."),
      f(10, "Autorrestauración", "Al final de tu turno puedes terminar hechizado, asustado o envenenado sobre ti."),
      f(13, "Desviar energía", "Desviar ataques funciona contra cualquier tipo de daño."),
      f(
        14,
        "Supervivencia disciplinada",
        "Competencia en todas las salvaciones; gastas 1 punto para repetir una fallida.",
      ),
      f(15, "Concentración perfecta", "Al tirar iniciativa, si tienes 3 puntos o menos, recuperas hasta 4."),
      f(18, "Defensa superior", "Gastas 3 puntos para tener resistencia a todo menos fuerza durante 1 minuto."),
      EPIC_BOON,
      f(20, "Cuerpo y mente", "Tu DES y tu SAB suben 4, hasta un máximo de 25."),
      ...subclassAt(3, 6, 11, 17),
    ],
    resources: [
      {
        id: "ki",
        name: "Puntos de concentración",
        recharge: "short",
        uses: { kind: "perLevel", from: 2 },
        actions: [
          { label: "Ráfaga de golpes" },
          { label: "Defensa paciente" },
          { label: "Paso del viento" },
          {
            label: "Golpe aturdidor",
            minLevel: 5,
            save: { ability: "con", dc: "wis" },
            conditions: ["stunned"],
            duration: { at: "start", rounds: 1 },
            onSaveNote:
              "Aunque la supere, hasta el inicio de tu siguiente turno su velocidad baja a la mitad y el siguiente ataque contra ella tiene ventaja.",
          },
        ],
      },
    ],
  },

  // ---------------- Paladín ----------------
  {
    classId: "paladin",
    edition: "2014",
    features: [
      f(1, "Sentido divino", "Acción: detectas celestiales, infernales y muertos vivientes cercanos."),
      f(
        1,
        "Imposición de manos",
        "Tienes una reserva de curación de 5 × tu nivel de paladín; 5 puntos curan una enfermedad o veneno.",
      ),
      f(2, "Estilo de combate", "Eliges un estilo de combate."),
      f(2, "Lanzamiento de conjuros", "Lanzas conjuros de paladín con CAR."),
      f(
        2,
        "Castigo divino",
        "Al impactar cuerpo a cuerpo, gastas un espacio para sumar 2d8 de daño radiante (+1d8 por nivel de espacio).",
      ),
      f(3, "Salud divina", "Eres inmune a las enfermedades."),
      f(3, "Canalizar divinidad", "Obtienes las opciones de Canalizar divinidad de tu juramento."),
      f(5, "Ataque adicional", "Atacas dos veces cuando usas la acción de Atacar."),
      f(6, "Aura de protección", "Tú y tus aliados a 10 pies suman tu CAR a las salvaciones (30 pies en nivel 18)."),
      f(10, "Aura de valor", "Tú y tus aliados a 10 pies no pueden quedar asustados (30 pies en nivel 18)."),
      f(11, "Castigo divino mejorado", "Tus ataques cuerpo a cuerpo hacen 1d8 de daño radiante extra."),
      f(14, "Toque purificador", "Acción: terminas un conjuro sobre ti o una criatura voluntaria."),
      ...subclassAt(3, 7, 15, 20),
    ],
    resources: [
      {
        id: "divineSense",
        name: "Sentido divino",
        recharge: "long",
        uses: { kind: "ability", ability: "cha", plus: 1, min: 1 },
      },
      {
        id: "layOnHands",
        name: "Imposición de manos (PG)",
        recharge: "long",
        uses: { kind: "perLevel", from: 1, times: 5 },
      },
      {
        id: "channel",
        name: "Canalizar divinidad",
        recharge: "short",
        uses: table([3, 1]),
        actions: [
          {
            label: "Arma sagrada",
            special: "sacredWeapon",
            note: "Juramento de devoción: suma tu CAR a los ataques con armas",
          },
          { label: "Opción de mi juramento" },
        ],
      },
      {
        id: "cleansingTouch",
        name: "Toque purificador",
        recharge: "long",
        uses: { kind: "ability", ability: "cha", min: 1, from: 14 },
      },
    ],
  },
  {
    classId: "paladin",
    edition: "2024",
    features: [
      f(
        1,
        "Imposición de manos",
        "Acción adicional: curas de una reserva de 5 × tu nivel de paladín; 5 puntos quitan el estado envenenado.",
      ),
      f(1, "Lanzamiento de conjuros", "Lanzas conjuros de paladín con CAR."),
      WEAPON_MASTERY,
      f(2, "Estilo de combate", "Obtienes una dote de Estilo de combate."),
      f(
        2,
        "Castigo del paladín",
        "Siempre tienes preparado Castigo divino y lo lanzas una vez gratis por descanso largo.",
      ),
      f(3, "Canalizar divinidad", "Usas Sentido divino y las opciones de tu juramento."),
      f(5, "Ataque adicional", "Atacas dos veces cuando usas la acción de Atacar."),
      f(5, "Corcel fiel", "Siempre tienes preparado Encontrar corcel y lo lanzas una vez gratis por descanso largo."),
      f(6, "Aura de protección", "Tú y tus aliados a 10 pies suman tu CAR a las salvaciones."),
      f(
        9,
        "Abjurar enemigos",
        "Canalizar divinidad: los enemigos que elijas hacen una salvación de SAB o quedan asustados.",
      ),
      f(10, "Aura de valor", "Tú y tus aliados en tu aura son inmunes a quedar asustados."),
      f(11, "Golpes radiantes", "Tus ataques con armas cuerpo a cuerpo hacen 1d8 de daño radiante extra."),
      f(
        14,
        "Toque restaurador",
        "Al usar Imposición de manos puedes gastar 5 puntos por estado para quitar cegado, hechizado, asustado, paralizado o aturdido.",
      ),
      f(18, "Expansión del aura", "Tus auras llegan a 30 pies."),
      EPIC_BOON,
      ...subclassAt(3, 7, 15, 20),
    ],
    resources: [
      {
        id: "layOnHands",
        name: "Imposición de manos (PG)",
        recharge: "long",
        uses: { kind: "perLevel", from: 1, times: 5 },
      },
      { id: "freeSmite", name: "Castigo divino gratis", recharge: "long", uses: table([2, 1]) },
      {
        id: "channel",
        name: "Canalizar divinidad",
        recharge: "shortOne",
        uses: table([3, 2], [11, 3]),
        actions: [
          { label: "Sentido divino" },
          {
            label: "Abjurar enemigos",
            minLevel: 9,
            save: { ability: "wis", dc: "spellAbility" },
            conditions: ["frightened"],
            duration: { at: "start", rounds: 10 },
          },
          {
            label: "Arma sagrada",
            minLevel: 3,
            special: "sacredWeapon",
            note: "Juramento de devoción: suma tu CAR a los ataques con armas",
          },
          { label: "Opción de mi juramento" },
        ],
      },
    ],
  },

  // ---------------- Explorador ----------------
  {
    classId: "ranger",
    edition: "2014",
    features: [
      f(
        1,
        "Enemigo predilecto",
        "Eliges un tipo de enemigo: ventaja para rastrearlo y recordar información sobre él (más tipos en niveles 6 y 14).",
      ),
      f(
        1,
        "Explorador nato",
        "Eliges un terreno predilecto donde viajas y rastreas mejor (más terrenos en niveles 6 y 10).",
      ),
      f(2, "Estilo de combate", "Eliges un estilo de combate."),
      f(2, "Lanzamiento de conjuros", "Lanzas conjuros de explorador con SAB."),
      f(3, "Consciencia primigenia", "Gastas un espacio para sentir ciertos tipos de criaturas cercanas."),
      f(5, "Ataque adicional", "Atacas dos veces cuando usas la acción de Atacar."),
      f(8, "Zancada por la tierra", "El terreno difícil no mágico no te frena."),
      f(10, "Ocultarse a plena vista", "Te camuflas en el entorno y ganas +10 a Sigilo mientras no te muevas."),
      f(14, "Desvanecerse", "Esconderte es una acción adicional y no te pueden rastrear por medios no mágicos."),
      f(18, "Sentidos salvajes", "Percibes criaturas invisibles a 30 pies."),
      f(20, "Asesino de enemigos", "Una vez por turno sumas SAB al ataque o al daño contra tu enemigo predilecto."),
      ...subclassAt(3, 7, 11, 15),
    ],
    resources: [],
  },
  {
    classId: "ranger",
    edition: "2024",
    features: [
      f(1, "Lanzamiento de conjuros", "Lanzas conjuros de explorador con SAB."),
      f(1, "Enemigo predilecto", "Siempre tienes preparado Marca del cazador y lo lanzas varias veces gratis."),
      WEAPON_MASTERY,
      f(2, "Explorador hábil", "Pericia en una habilidad y dos idiomas más."),
      f(2, "Estilo de combate", "Obtienes una dote de Estilo de combate."),
      f(5, "Ataque adicional", "Atacas dos veces cuando usas la acción de Atacar."),
      f(
        6,
        "Vagabundo",
        "+10 pies de velocidad y velocidad de trepar y nadar igual a tu velocidad, sin armadura pesada.",
      ),
      f(9, "Pericia", "Pericia en dos habilidades más."),
      f(10, "Incansable", "Acción: ganas PG temporales; un descanso corto te quita un nivel de agotamiento."),
      f(13, "Acecho implacable", "Tu concentración en Marca del cazador no se rompe por recibir daño."),
      f(14, "Velo de la naturaleza", "Acción adicional: te vuelves invisible hasta el final de tu siguiente turno."),
      f(17, "Cazador preciso", "Tienes ventaja en los ataques contra la criatura marcada por Marca del cazador."),
      f(18, "Sentidos salvajes", "Tienes vista ciega a 30 pies."),
      EPIC_BOON,
      f(20, "Asesino de enemigos", "El daño de Marca del cazador sube a 1d10."),
      ...subclassAt(3, 7, 11, 15),
    ],
    resources: [
      {
        id: "favoredEnemy",
        name: "Marca del cazador gratis",
        recharge: "long",
        uses: table([1, 2], [5, 3], [9, 4], [13, 5], [17, 6]),
      },
    ],
  },

  // ---------------- Pícaro ----------------
  {
    classId: "rogue",
    edition: "2014",
    features: [
      f(
        1,
        "Pericia",
        "Duplicas la competencia en dos habilidades (o una y herramientas de ladrón; dos más en nivel 6).",
      ),
      f(
        1,
        "Ataque furtivo",
        "Una vez por turno, daño extra (1d6 por cada 2 niveles) con ventaja o con un aliado junto al objetivo, usando armas sutiles o a distancia.",
      ),
      f(1, "Jerga de ladrones", "Conoces el lenguaje secreto de los ladrones."),
      f(2, "Acción astuta", "Acción adicional: Correr, Retirarse o Esconderse."),
      f(5, "Esquiva asombrosa", "Reacción: reduces a la mitad el daño de un ataque que puedas ver."),
      f(7, "Evasión", "Si superas una salvación de DES para mitad de daño, no sufres daño; si fallas, la mitad."),
      f(
        11,
        "Talento fiable",
        "En pruebas de habilidades en que eres competente, un 9 o menos en el d20 cuenta como 10.",
      ),
      f(14, "Sentido ciego", "Notas criaturas escondidas o invisibles a 10 pies si puedes oír."),
      f(15, "Mente escurridiza", "Competencia en salvaciones de SAB."),
      f(18, "Escurridizo", "Ningún ataque tiene ventaja contra ti mientras no estés incapacitado."),
      f(20, "Golpe de suerte", "Conviertes un ataque fallado en impacto, o una prueba fallida en un 20."),
      ...subclassAt(3, 9, 13, 17),
    ],
    resources: [{ id: "strokeOfLuck", name: "Golpe de suerte", recharge: "short", uses: table([20, 1]) }],
  },
  {
    classId: "rogue",
    edition: "2024",
    features: [
      f(1, "Pericia", "Duplicas la competencia en dos habilidades (dos más en nivel 6)."),
      f(
        1,
        "Ataque furtivo",
        "Una vez por turno, daño extra (1d6 por cada 2 niveles) con ventaja o con un aliado junto al objetivo, usando armas sutiles o a distancia.",
      ),
      f(1, "Jerga de ladrones", "Conoces la jerga de ladrones y un idioma más."),
      WEAPON_MASTERY,
      f(2, "Acción astuta", "Acción adicional: Correr, Retirarse o Esconderse."),
      f(3, "Apuntar con firmeza", "Acción adicional: ventaja en tu siguiente ataque si no te mueves este turno."),
      f(5, "Golpe astuto", "Cambias dados de Ataque furtivo por efectos: envenenar, derribar o retirarte."),
      f(5, "Esquiva asombrosa", "Reacción: reduces a la mitad el daño de un ataque que puedas ver."),
      f(7, "Evasión", "Si superas una salvación de DES para mitad de daño, no sufres daño; si fallas, la mitad."),
      f(
        7,
        "Talento fiable",
        "En pruebas de habilidades en que eres competente, un 9 o menos en el d20 cuenta como 10.",
      ),
      f(11, "Golpe astuto mejorado", "Puedes aplicar dos efectos de Golpe astuto a la vez."),
      f(14, "Golpes taimados", "Nuevos efectos de Golpe astuto: aturdir, dejar inconsciente u ofuscar."),
      f(15, "Mente escurridiza", "Competencia en salvaciones de SAB y CAR."),
      f(18, "Escurridizo", "Ningún ataque tiene ventaja contra ti mientras no estés incapacitado."),
      EPIC_BOON,
      f(20, "Golpe de suerte", "Si fallas una prueba d20, la conviertes en un 20."),
      ...subclassAt(3, 9, 13, 17),
    ],
    resources: [{ id: "strokeOfLuck", name: "Golpe de suerte", recharge: "short", uses: table([20, 1]) }],
  },

  // ---------------- Hechicero ----------------
  {
    classId: "sorcerer",
    edition: "2014",
    features: [
      f(1, "Lanzamiento de conjuros", "Lanzas conjuros de hechicero con CAR."),
      f(2, "Fuente de magia", "Tienes puntos de hechicería: los conviertes en espacios de conjuro y viceversa."),
      f(
        3,
        "Metamagia",
        "Eliges dos opciones para modificar tus conjuros con puntos de hechicería (una más en niveles 10 y 17).",
      ),
      f(20, "Restauración hechicera", "Recuperas 4 puntos de hechicería con un descanso corto."),
      ...subclassAt(1, 6, 14, 18),
    ],
    resources: [
      { id: "sorceryPoints", name: "Puntos de hechicería", recharge: "long", uses: { kind: "perLevel", from: 2 } },
    ],
  },
  {
    classId: "sorcerer",
    edition: "2024",
    features: [
      f(1, "Lanzamiento de conjuros", "Lanzas conjuros de hechicero con CAR."),
      f(
        1,
        "Hechicería innata",
        "Acción adicional: durante 1 minuto, tu CD de conjuros sube 1 y tus ataques de conjuro tienen ventaja.",
      ),
      f(2, "Fuente de magia", "Tienes puntos de hechicería: los conviertes en espacios de conjuro y viceversa."),
      f(2, "Metamagia", "Eliges dos opciones para modificar tus conjuros (dos más en niveles 10 y 17)."),
      f(5, "Restauración hechicera", "En un descanso corto recuperas puntos de hechicería hasta la mitad de tu nivel."),
      f(
        7,
        "Hechicería encarnada",
        "Gastas 2 puntos para usar Hechicería innata sin usos, y aplicas dos metamagias a un conjuro.",
      ),
      EPIC_BOON,
      f(20, "Apoteosis arcana", "Con Hechicería innata activa, una metamagia por turno no cuesta puntos."),
      ...subclassAt(3, 6, 14, 18),
    ],
    resources: [
      { id: "innateSorcery", name: "Hechicería innata", recharge: "long", uses: table([1, 2]) },
      { id: "sorceryPoints", name: "Puntos de hechicería", recharge: "long", uses: { kind: "perLevel", from: 2 } },
      { id: "sorcerousRestoration", name: "Restauración hechicera", recharge: "long", uses: table([5, 1]) },
    ],
  },

  // ---------------- Brujo ----------------
  {
    classId: "warlock",
    edition: "2014",
    features: [
      f(1, "Magia de pacto", "Lanzas conjuros de brujo con CAR; tus espacios se recuperan con descanso corto."),
      f(
        2,
        "Invocaciones sobrenaturales",
        "Eliges dos invocaciones (más al subir: 3 en nivel 5, 4 en 7, 5 en 9, 6 en 12, 7 en 15, 8 en 18).",
      ),
      f(3, "Don del pacto", "Eliges Pacto de la cadena, del filo o del tomo."),
      f(
        11,
        "Arcanum místico",
        "Eliges un conjuro de nivel 6 que lanzas una vez por descanso largo (nivel 7 en 13, 8 en 15, 9 en 17).",
      ),
      f(
        20,
        "Maestro sobrenatural",
        "Una vez por descanso largo, pasas 1 minuto rogando a tu patrón y recuperas tus espacios de pacto.",
      ),
      ...subclassAt(1, 6, 10, 14),
    ],
    resources: [
      {
        id: "arcanum",
        name: "Arcanum místico",
        recharge: "long",
        uses: table([11, 1], [13, 2], [15, 3], [17, 4]),
        note: "Un uso por cada nivel de arcanum.",
      },
      { id: "eldritchMaster", name: "Maestro sobrenatural", recharge: "long", uses: table([20, 1]) },
    ],
  },
  {
    classId: "warlock",
    edition: "2024",
    features: [
      f(
        1,
        "Invocaciones sobrenaturales",
        "Eliges una invocación (más al subir: 3 en nivel 2, 5 en 5, 6 en 7, 7 en 9, 8 en 12, 9 en 15, 10 en 18).",
      ),
      f(1, "Magia de pacto", "Lanzas conjuros de brujo con CAR; tus espacios se recuperan con descanso corto."),
      f(
        2,
        "Astucia mágica",
        "Una vez por descanso largo, con 1 minuto de ritual, recuperas la mitad de tus espacios de pacto.",
      ),
      f(
        9,
        "Contactar patrón",
        "Siempre tienes preparado Contactar con otro plano y lo lanzas gratis una vez por descanso largo.",
      ),
      f(
        11,
        "Arcanum místico",
        "Eliges un conjuro de nivel 6 que lanzas una vez por descanso largo (nivel 7 en 13, 8 en 15, 9 en 17).",
      ),
      EPIC_BOON,
      f(20, "Maestro sobrenatural", "Astucia mágica recupera todos tus espacios de pacto."),
      ...subclassAt(3, 6, 10, 14),
    ],
    resources: [
      { id: "magicalCunning", name: "Astucia mágica", recharge: "long", uses: table([2, 1]) },
      {
        id: "arcanum",
        name: "Arcanum místico",
        recharge: "long",
        uses: table([11, 1], [13, 2], [15, 3], [17, 4]),
        note: "Un uso por cada nivel de arcanum.",
      },
    ],
  },

  // ---------------- Mago ----------------
  {
    classId: "wizard",
    edition: "2014",
    features: [
      f(1, "Lanzamiento de conjuros", "Lanzas conjuros de mago con INT desde tu libro de conjuros."),
      f(
        1,
        "Recuperación arcana",
        "Tras un descanso corto, recuperas espacios cuyos niveles sumen hasta la mitad de tu nivel de mago (ninguno de nivel 6 o más).",
      ),
      f(18, "Dominio de conjuros", "Eliges un conjuro de nivel 1 y uno de nivel 2 que lanzas sin gastar espacios."),
      f(
        20,
        "Conjuros distintivos",
        "Eliges dos conjuros de nivel 3 que siempre tienes preparados y lanzas una vez cada uno sin espacio.",
      ),
      ...subclassAt(2, 6, 10, 14),
    ],
    resources: [{ id: "arcaneRecovery", name: "Recuperación arcana", recharge: "long", uses: table([1, 1]) }],
  },
  {
    classId: "wizard",
    edition: "2024",
    features: [
      f(1, "Lanzamiento de conjuros", "Lanzas conjuros de mago con INT desde tu libro de conjuros."),
      f(1, "Ritualista", "Puedes lanzar como ritual cualquier conjuro ritual de tu libro sin tenerlo preparado."),
      f(
        1,
        "Recuperación arcana",
        "Tras un descanso corto, recuperas espacios cuyos niveles sumen hasta la mitad de tu nivel de mago (ninguno de nivel 6 o más).",
      ),
      f(
        2,
        "Erudito",
        "Pericia en una de estas habilidades: Arcanos, Historia, Investigación, Medicina, Naturaleza o Religión.",
      ),
      f(5, "Memorizar conjuro", "Tras un descanso corto, cambias un conjuro preparado por otro de tu libro."),
      f(18, "Dominio de conjuros", "Eliges un conjuro de nivel 1 y uno de nivel 2 que lanzas sin gastar espacios."),
      EPIC_BOON,
      f(
        20,
        "Conjuros distintivos",
        "Eliges dos conjuros de nivel 3 que siempre tienes preparados y lanzas una vez cada uno sin espacio.",
      ),
      ...subclassAt(3, 6, 10, 14),
    ],
    resources: [{ id: "arcaneRecovery", name: "Recuperación arcana", recharge: "long", uses: table([1, 1]) }],
  },
];

export function findProgression(classId: string | null, edition: Edition): ClassProgression | undefined {
  if (!classId) return undefined;
  return PROGRESSIONS.find((progression) => progression.classId === classId && progression.edition === edition);
}

export const ALL_PROGRESSIONS: readonly ClassProgression[] = PROGRESSIONS;
