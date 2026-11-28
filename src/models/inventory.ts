import type { InventoryItem, ItemCategory } from "./character";

type ItemChanges = Partial<Omit<InventoryItem, "id">>;

// Crea un objeto nuevo con valores iniciales razonables según su categoría.
export function createInventoryItem(name: string, category: ItemCategory): InventoryItem {
  return {
    id: crypto.randomUUID(),
    name: name.trim(),
    category,
    description: "",
    quantity: 1,
    weight: 0,
    value: 0,
    properties: "",
    equipped: false,
    attuned: false,
    charges: null,
    armor: category === "armor" ? { type: "light", baseAc: 11, stealthDisadvantage: false } : null,
    acBonus: category === "shield" ? 2 : 0,
  };
}

function mapItem(
  inventory: InventoryItem[],
  id: string,
  change: (item: InventoryItem) => InventoryItem,
): InventoryItem[] {
  return inventory.map((item) => (item.id === id ? change(item) : item));
}

export function updateItem(inventory: InventoryItem[], id: string, changes: ItemChanges): InventoryItem[] {
  return mapItem(inventory, id, (item) => ({ ...item, ...changes }));
}

export function removeItem(inventory: InventoryItem[], id: string): InventoryItem[] {
  return inventory.filter((item) => item.id !== id);
}

// Suma o resta unidades. La cantidad nunca baja de 0.
export function adjustQuantity(inventory: InventoryItem[], id: string, delta: number): InventoryItem[] {
  return mapItem(inventory, id, (item) => ({ ...item, quantity: Math.max(0, item.quantity + delta) }));
}

// Gasta un uso o carga. Nunca baja de 0.
export function spendCharge(inventory: InventoryItem[], id: string): InventoryItem[] {
  return mapItem(inventory, id, (item) =>
    item.charges ? { ...item, charges: { ...item.charges, current: Math.max(0, item.charges.current - 1) } } : item,
  );
}

// Equipa o desequipa. Equipar una armadura quita la otra armadura equipada;
// lo mismo con los escudos. Las armas y otros objetos no se afectan entre sí.
export function toggleEquipped(inventory: InventoryItem[], id: string): InventoryItem[] {
  const target = inventory.find((item) => item.id === id);
  if (!target) return inventory;

  const equipping = !target.equipped;
  const exclusive = target.category === "armor" || target.category === "shield";

  return inventory.map((item) => {
    if (item.id === id) return { ...item, equipped: equipping };
    if (equipping && exclusive && item.category === target.category) return { ...item, equipped: false };
    return item;
  });
}