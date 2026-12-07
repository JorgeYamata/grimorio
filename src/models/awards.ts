import { z } from "zod";
import { itemCategorySchema, type Character, type Currency } from "./character";
import { createInventoryItem } from "./inventory";

// Recompensas que el DM da desde su mesa (tabla table_awards en Supabase, ver supabase/recompensas.sql).

const coinsSchema = z.object({
  cp: z.number().int().min(0).default(0),
  sp: z.number().int().min(0).default(0),
  ep: z.number().int().min(0).default(0),
  gp: z.number().int().min(0).default(0),
  pp: z.number().int().min(0).default(0),
});

export const awardItemSchema = z.object({
  name: z.string().trim().min(1, "El objeto necesita un nombre").max(80),
  quantity: z.number().int().min(1, "La cantidad debe ser al menos 1").default(1),
  weight: z.number().min(0).default(0),
  value: z.number().min(0).default(0),
  description: z.string().max(2000).default(""),
  category: itemCategorySchema.default("other"),
});
export type AwardItem = z.infer<typeof awardItemSchema>;

export const awardSchema = z.object({
  id: z.string(),
  table_id: z.string(),
  user_id: z.string(),
  character_id: z.string(),
  kind: z.enum(["xp", "coins", "item", "inspiration", "level"]),
  xp: z.number().int().nullable(),
  payload: z.unknown().nullable(),
  note: z.string(),
  created_at: z.string(),
  claimed_at: z.string().nullable(),
});
export type Award = z.infer<typeof awardSchema>;

// Lo que el DM llena en el formulario (sin ids ni fechas).
export type AwardInput =
  | { kind: "xp"; xp: number; note: string }
  | { kind: "coins"; coins: Partial<Currency>; note: string }
  | { kind: "item"; item: AwardItem; note: string }
  | { kind: "inspiration"; amount: number; note: string }
  | { kind: "level"; levels: number; note: string };

const inspirationSchema = z.object({ amount: z.number().int().min(1).max(10).default(1) });
const levelSchema = z.object({ levels: z.number().int().min(1).max(5).default(1) });

const coinLabels: Record<keyof Currency, string> = { cp: "pc", sp: "pp", ep: "pe", gp: "po", pp: "ppt" };

export function formatCoins(coins: Partial<Currency>): string {
  const parts = (Object.keys(coinLabels) as (keyof Currency)[])
    .filter((coin) => (coins[coin] ?? 0) > 0)
    .map((coin) => `${coins[coin]} ${coinLabels[coin]}`);
  return parts.length > 0 ? parts.join(", ") : "0 monedas";
}

// Texto corto para el historial y los avisos: "+300 XP", "15 po", "Poción de curación ×2".
export function describeAward(award: Pick<Award, "kind" | "xp" | "payload">): string {
  if (award.kind === "xp") {
    const xp = award.xp ?? 0;
    return `${xp >= 0 ? "+" : ""}${xp.toLocaleString("es-MX")} XP`;
  }
  if (award.kind === "coins") {
    const coins = coinsSchema.safeParse(award.payload);
    return coins.success ? formatCoins(coins.data) : "Monedas";
  }
  if (award.kind === "inspiration") {
    const amount = inspirationSchema.safeParse(award.payload ?? {}).data?.amount ?? 1;
    return amount > 1 ? `Inspiración ×${amount}` : "Inspiración";
  }
  if (award.kind === "level") {
    const levels = levelSchema.safeParse(award.payload ?? {}).data?.levels ?? 1;
    return levels > 1 ? `Subir ${levels} niveles (hito)` : "Subir de nivel (hito)";
  }
  const item = awardItemSchema.safeParse(award.payload);
  if (!item.success) return "Objeto";
  return item.data.quantity > 1 ? `${item.data.name} ×${item.data.quantity}` : item.data.name;
}

// Cambios que una recompensa hace en la hoja del personaje. La XP nunca baja de 0.
type AwardTarget = Pick<
  Character,
  "xp" | "inventory" | "currency" | "inspiration" | "houseRules" | "levelUpsAvailable" | "classes"
>;

// Lee recompensas del servidor saltándose las que esta versión de la app no entiende
// (por ejemplo, un tipo nuevo que el DM dio desde una versión más reciente): se quedan pendientes.
export function parseKnownAwards(rows: unknown): Award[] {
  if (!Array.isArray(rows)) return [];
  return rows.flatMap((row) => {
    const result = awardSchema.safeParse(row);
    return result.success ? [result.data] : [];
  });
}

export function applyAward(
  character: AwardTarget,
  award: Pick<Award, "kind" | "xp" | "payload">,
): Partial<Pick<Character, "xp" | "inventory" | "currency" | "inspiration" | "levelUpsAvailable">> {
  if (award.kind === "inspiration") {
    const { amount } = inspirationSchema.parse(award.payload ?? {});
    const max = character.houseRules.maxInspiration;
    return { inspiration: Math.min(max, character.inspiration + amount) };
  }
  if (award.kind === "level") {
    // Nunca más subidas de las que faltan para el nivel 20.
    const { levels } = levelSchema.parse(award.payload ?? {});
    const level = character.classes.reduce((sum, characterClass) => sum + characterClass.level, 0);
    const room = Math.max(0, 20 - level - (character.levelUpsAvailable ?? 0));
    return { levelUpsAvailable: (character.levelUpsAvailable ?? 0) + Math.min(levels, room) };
  }
  if (award.kind === "xp") {
    return { xp: Math.max(0, character.xp + (award.xp ?? 0)) };
  }
  if (award.kind === "coins") {
    const coins = coinsSchema.parse(award.payload ?? {});
    return {
      currency: {
        cp: character.currency.cp + coins.cp,
        sp: character.currency.sp + coins.sp,
        ep: character.currency.ep + coins.ep,
        gp: character.currency.gp + coins.gp,
        pp: character.currency.pp + coins.pp,
      },
    };
  }
  const item = awardItemSchema.parse(award.payload);
  const created = {
    ...createInventoryItem(item.name, item.category),
    quantity: item.quantity,
    weight: item.weight,
    value: item.value,
    description: item.description,
  };
  return { inventory: [...character.inventory, created] };
}

// Convierte lo que llenó el DM en las columnas de la tabla.
export function awardColumns(input: AwardInput): {
  kind: Award["kind"];
  xp: number | null;
  payload: unknown;
  note: string;
} {
  const note = input.note.trim().slice(0, 200);
  if (input.kind === "xp") return { kind: "xp", xp: input.xp, payload: null, note };
  if (input.kind === "coins") return { kind: "coins", xp: null, payload: coinsSchema.parse(input.coins), note };
  if (input.kind === "inspiration") {
    return { kind: "inspiration", xp: null, payload: inspirationSchema.parse({ amount: input.amount }), note };
  }
  if (input.kind === "level")
    return { kind: "level", xp: null, payload: levelSchema.parse({ levels: input.levels }), note };
  return { kind: "item", xp: null, payload: awardItemSchema.parse(input.item), note };
}
