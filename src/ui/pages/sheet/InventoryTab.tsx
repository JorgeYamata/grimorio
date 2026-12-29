import { useState } from "react";
import { useOutletContext } from "react-router";
import { updateCharacter } from "../../../db/characterRepository";
import {
  encumbranceRuleSchema,
  itemCategorySchema,
  type Character,
  type Currency,
  type EncumbranceRule,
  type InventoryItem,
  type ItemCategory,
} from "../../../models/character";
import { findWeapon, weaponsFor } from "../../../content/srd/weapons";
import { createMagicItem, findMagicItem, MAGIC_ITEMS } from "../../../content/srd/magicItems";
import { ARMORS, createArmorItem, findArmor } from "../../../content/srd/armors";
import ItemUseButtons from "../../components/ItemUseButtons";
import { useLiveQuery } from "dexie-react-hooks";
import { listCustomItems } from "../../../db/spellRepository";
import { itemFromPack } from "../../../content/packs/packItems";
import { attunedCount, isItemActive, MAX_ATTUNED } from "../../../rules/core/itemEffects";
import {
  adjustQuantity,
  createInventoryItem,
  createWeaponItem,
  removeItem,
  spendCharge,
  toggleEquipped,
  updateItem,
} from "../../../models/inventory";
import { computeStats } from "../../../rules/characterStats";
import { defaultWeaponProficiency } from "../../../rules/core/attacks";
import { currencyInGold } from "../../../rules/core/equipment";
import EditableField from "../../components/EditableField";
import ItemEditor from "../../components/ItemEditor";
import { describeItemEffect } from "../../components/itemEffectLabels";
import { coinLabels, encumbranceRuleLabels, formatNumber, itemCategoryLabels, loadStatusLabels } from "../../labels";
import { convertDistances, useDistanceUnits } from "../../units";

const coinOrder: (keyof Currency)[] = ["cp", "sp", "ep", "gp", "pp"];
const armorGroupLabels = { light: "Ligeras", medium: "Medias", heavy: "Pesadas", shield: "Escudo" } as const;

// Normal, +1, +2 o +3 (armas y armaduras mágicas).
function BonusSelect({ value, onChange, label }: { value: number; onChange: (value: number) => void; label: string }) {
  return (
    <select value={value} aria-label={label} onChange={(e) => onChange(Number(e.target.value))}>
      <option value={0}>Normal</option>
      <option value={1}>+1</option>
      <option value={2}>+2</option>
      <option value={3}>+3</option>
    </select>
  );
}
const equippableCategories: ItemCategory[] = ["weapon", "armor", "shield", "magic", "other"];

export default function InventoryTab() {
  const character = useOutletContext<Character>();
  const units = useDistanceUnits();
  const stats = computeStats(character);
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState<ItemCategory>("gear");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [weaponId, setWeaponId] = useState("");
  const [magicId, setMagicId] = useState("");
  const [weaponBonus, setWeaponBonus] = useState(0); // arma mágica +1/+2/+3
  const [armorId, setArmorId] = useState("");
  const [armorBonus, setArmorBonus] = useState(0);
  const [packItemId, setPackItemId] = useState("");
  // Objetos de tus paquetes (y de tu mesa) de esta edición o de las dos.
  const packItems = (useLiveQuery(listCustomItems, []) ?? []).filter(
    (item) => item.edition === null || item.edition === character.edition,
  );
  const attuned = attunedCount(character.inventory);

  const saveInventory = (inventory: InventoryItem[]) => updateCharacter(character.id, { inventory });

  function handleAdd() {
    if (newName.trim() === "") return;
    const item = createInventoryItem(newName, newCategory);
    void saveInventory([...character.inventory, item]);
    setNewName("");
    setEditingId(item.id); // abre el editor para completar peso, valor, etc.
  }

  // Arma del catálogo SRD: trae daño, propiedades, peso y precio; la competencia se calcula por clase.
  function handleAddWeapon() {
    const definition = findWeapon(character.edition, weaponId);
    if (!definition) return;
    const base = createWeaponItem(definition, defaultWeaponProficiency(definition.martial, character.classes));
    // Arma +1/+2/+3: suma al ataque y al daño.
    const item =
      weaponBonus > 0 && base.weapon
        ? {
            ...base,
            name: `${base.name} +${weaponBonus}`,
            category: "weapon" as const,
            value: 0,
            weapon: { ...base.weapon, attackBonus: weaponBonus, damageBonus: weaponBonus },
          }
        : base;
    void saveInventory([...character.inventory, item]);
    setWeaponId("");
    setWeaponBonus(0);
  }

  // Armadura o escudo del catálogo SRD, normal o mágico.
  function handleAddArmor() {
    const definition = findArmor(armorId);
    if (!definition) return;
    void saveInventory([...character.inventory, createArmorItem(definition, armorBonus)]);
    setArmorId("");
    setArmorBonus(0);
  }

  // Objeto mágico del catálogo SRD con sus efectos ya listos.
  function handleAddMagic() {
    const definition = findMagicItem(magicId);
    if (!definition) return;
    void saveInventory([...character.inventory, createMagicItem(definition)]);
    setMagicId("");
  }

  function handleAddPackItem() {
    const custom = packItems.find((item) => item.id === packItemId);
    if (!custom) return;
    void saveInventory([...character.inventory, itemFromPack(custom)]);
    setPackItemId("");
  }

  function handleDelete(item: InventoryItem) {
    if (!window.confirm(`¿Eliminar "${item.name}" del inventario?`)) return;
    void saveInventory(removeItem(character.inventory, item.id));
  }

  return (
    <div className="inventory">
      <section className="panel">
        <h2>Clase de armadura</h2>
        <div className="ac-row">
          <span className="ac-value">{stats.armorClass.value}</span>
          <div>
            {stats.armorClass.stealthDisadvantage && <p className="hint">Tu armadura da desventaja en Sigilo.</p>}
            {stats.armorClass.warnings.map((warning) => (
              <p key={warning} className="field-error">
                {warning}
              </p>
            ))}
          </div>
        </div>
        <EditableField
          label="Bonificador extra de CA (rasgos, reglas de la casa)"
          kind="number"
          value={character.combat.acMisc}
          onSave={(v) => updateCharacter(character.id, { combat: { ...character.combat, acMisc: Number(v) } })}
        />
        <p className="hint">Se calcula con la armadura y el escudo equipados, tu Destreza y los objetos equipados.</p>
      </section>

      <section className="panel">
        <h2>Monedas</h2>
        <div className="coin-grid">
          {coinOrder.map((coin) => (
            <EditableField
              key={coin}
              label={coinLabels[coin]}
              kind="number"
              min={0}
              value={character.currency[coin]}
              onSave={(v) => updateCharacter(character.id, { currency: { ...character.currency, [coin]: Number(v) } })}
            />
          ))}
        </div>
        <p className="hint">Total: {formatNumber(currencyInGold(character.currency))} po</p>
      </section>

      <section className="panel">
        <h2>Carga</h2>
        <p>
          Peso total: <strong>{formatNumber(stats.totalWeight)} lb</strong>
          {stats.load.capacity !== null && ` de ${stats.load.capacity} lb`}
        </p>
        {character.houseRules.encumbrance !== "off" && (
          <p className={stats.load.status === "ok" ? "hint" : "field-error"}>
            {convertDistances(loadStatusLabels[stats.load.status], units)}
          </p>
        )}
        <label className="field">
          <span>Regla de carga</span>
          <select
            value={character.houseRules.encumbrance}
            onChange={(event) =>
              void updateCharacter(character.id, {
                houseRules: { ...character.houseRules, encumbrance: event.target.value as EncumbranceRule },
              })
            }
          >
            {encumbranceRuleSchema.options.map((rule) => (
              <option key={rule} value={rule}>
                {encumbranceRuleLabels[rule]}
              </option>
            ))}
          </select>
        </label>
        <p className="hint">Incluye las monedas (50 = 1 lb). Calculado para criaturas Medianas o Pequeñas.</p>
      </section>

      <section className="panel inventory-items">
        <h2>Objetos</h2>

        <form
          className="add-item"
          onSubmit={(event) => {
            event.preventDefault();
            handleAdd();
          }}
        >
          <input
            value={newName}
            onChange={(event) => setNewName(event.target.value)}
            placeholder="Nombre del objeto"
            aria-label="Nombre del objeto nuevo"
          />
          <select
            value={newCategory}
            onChange={(event) => setNewCategory(event.target.value as ItemCategory)}
            aria-label="Categoría del objeto nuevo"
          >
            {itemCategorySchema.options.map((category) => (
              <option key={category} value={category}>
                {itemCategoryLabels[category]}
              </option>
            ))}
          </select>
          <button type="submit" className="button button-primary" disabled={newName.trim() === ""}>
            Agregar
          </button>
        </form>

        <div className="add-item">
          <select value={weaponId} aria-label="Arma del catálogo" onChange={(e) => setWeaponId(e.target.value)}>
            <option value="">Agregar un arma del catálogo…</option>
            <optgroup label="Sencillas">
              {weaponsFor(character.edition)
                .filter((weapon) => !weapon.martial)
                .map((weapon) => (
                  <option key={weapon.id} value={weapon.id}>
                    {weapon.name} · {weapon.damage}
                  </option>
                ))}
            </optgroup>
            <optgroup label="Marciales">
              {weaponsFor(character.edition)
                .filter((weapon) => weapon.martial)
                .map((weapon) => (
                  <option key={weapon.id} value={weapon.id}>
                    {weapon.name} · {weapon.damage}
                  </option>
                ))}
            </optgroup>
          </select>
          <BonusSelect value={weaponBonus} onChange={setWeaponBonus} label="Bonificador mágico del arma" />
          <button type="button" className="button" disabled={!weaponId} onClick={handleAddWeapon}>
            Agregar arma
          </button>
        </div>
        <p className="hint">Las armas aparecen en la pestaña Combate con su ataque y su daño listos para tirar.</p>

        <div className="add-item">
          <select value={armorId} aria-label="Armadura del catálogo" onChange={(e) => setArmorId(e.target.value)}>
            <option value="">Agregar una armadura o escudo…</option>
            {(["light", "medium", "heavy", "shield"] as const).map((type) => (
              <optgroup key={type} label={armorGroupLabels[type]}>
                {ARMORS.filter((armor) => armor.type === type).map((armor) => (
                  <option key={armor.id} value={armor.id}>
                    {armor.name} · {armor.type === "shield" ? `+${armor.baseAc}` : `CA ${armor.baseAc}`}
                    {armor.type === "light" ? " + DES" : armor.type === "medium" ? " + DES (máx. 2)" : ""}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          <BonusSelect value={armorBonus} onChange={setArmorBonus} label="Bonificador mágico de la armadura" />
          <button type="button" className="button" disabled={!armorId} onClick={handleAddArmor}>
            Agregar armadura
          </button>
        </div>

        <div className="add-item">
          <select value={magicId} aria-label="Objeto mágico del catálogo" onChange={(e) => setMagicId(e.target.value)}>
            <option value="">Agregar un objeto mágico del catálogo…</option>
            {MAGIC_ITEMS.map((definition) => (
              <option key={definition.id} value={definition.id}>
                {definition.name}
              </option>
            ))}
          </select>
          <button type="button" className="button" disabled={!magicId} onClick={handleAddMagic}>
            Agregar objeto
          </button>
        </div>
        {packItems.length > 0 && (
          <div className="add-item">
            <select
              value={packItemId}
              aria-label="Objeto de tus paquetes"
              onChange={(e) => setPackItemId(e.target.value)}
            >
              <option value="">Agregar de tus paquetes…</option>
              {packItems.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.item.name} · {item.source}
                </option>
              ))}
            </select>
            <button type="button" className="button" disabled={!packItemId} onClick={handleAddPackItem}>
              Agregar
            </button>
          </div>
        )}
        <p className={attuned > MAX_ATTUNED ? "field-error" : "hint"}>
          Objetos sintonizados: {attuned} de {MAX_ATTUNED}.
          {attuned > MAX_ATTUNED && " Solo puedes estar sintonizado con 3 a la vez; quita la sintonía a alguno."} Los
          objetos con efectos (CA, salvaciones, características…) se suman solos a la hoja mientras funcionan.
        </p>

        {character.inventory.length === 0 ? (
          <p className="muted">Tu inventario está vacío.</p>
        ) : (
          <ul className="item-list">
            {character.inventory.map((item) => {
              const details = [
                item.weight > 0 ? `${formatNumber(item.weight * item.quantity)} lb` : "",
                item.charges ? `Usos: ${item.charges.current}/${item.charges.max}` : "",
                item.properties,
                item.effects.map(describeItemEffect).join(", "),
              ].filter(Boolean);

              return (
                <li key={item.id} className={`item-row ${item.equipped ? "equipped" : ""}`}>
                  <div className="item-main">
                    <div>
                      <strong>{item.name}</strong>
                      <span className="muted"> · {itemCategoryLabels[item.category]}</span>
                      {item.equipped && <span className="item-tag">Equipado</span>}
                      {item.attuned && <span className="item-tag">Sintonizado</span>}
                      {item.requiresAttunement && !item.attuned && (
                        <span className="item-tag item-tag-off">Sin sintonizar: no funciona</span>
                      )}
                      {isItemActive(item) && <span className="item-tag">✦ Activo</span>}
                    </div>
                    {details.length > 0 && <div className="item-meta muted">{details.join(" · ")}</div>}
                    <ItemUseButtons
                      character={character}
                      item={item}
                      onSave={(next) =>
                        saveInventory(character.inventory.map((entry) => (entry.id === next.id ? next : entry)))
                      }
                    />
                  </div>

                  <div className="item-actions">
                    <div className="qty">
                      <button
                        type="button"
                        className="button small"
                        aria-label={`Quitar una unidad de ${item.name}`}
                        onClick={() => void saveInventory(adjustQuantity(character.inventory, item.id, -1))}
                      >
                        −
                      </button>
                      <span>{item.quantity}</span>
                      <button
                        type="button"
                        className="button small"
                        aria-label={`Agregar una unidad de ${item.name}`}
                        onClick={() => void saveInventory(adjustQuantity(character.inventory, item.id, 1))}
                      >
                        +
                      </button>
                    </div>

                    {item.charges && item.uses.length === 0 && (
                      <button
                        type="button"
                        className="button small"
                        disabled={item.charges.current === 0}
                        onClick={() => void saveInventory(spendCharge(character.inventory, item.id))}
                      >
                        Usar
                      </button>
                    )}

                    {equippableCategories.includes(item.category) && (
                      <button
                        type="button"
                        className={`button small ${item.equipped ? "button-primary" : ""}`}
                        onClick={() => void saveInventory(toggleEquipped(character.inventory, item.id))}
                      >
                        {item.equipped ? "Quitar" : "Equipar"}
                      </button>
                    )}

                    {item.requiresAttunement && (
                      <button
                        type="button"
                        className={`button small ${item.attuned ? "button-primary" : ""}`}
                        disabled={!item.attuned && attuned >= MAX_ATTUNED}
                        title={!item.attuned && attuned >= MAX_ATTUNED ? "Ya tienes 3 objetos sintonizados" : undefined}
                        onClick={() =>
                          void saveInventory(updateItem(character.inventory, item.id, { attuned: !item.attuned }))
                        }
                      >
                        {item.attuned ? "Quitar sintonía" : "Sintonizar"}
                      </button>
                    )}

                    <button
                      type="button"
                      className="button small"
                      onClick={() => setEditingId(editingId === item.id ? null : item.id)}
                    >
                      {editingId === item.id ? "Cerrar" : "Editar"}
                    </button>

                    <button
                      type="button"
                      className="button small button-danger"
                      aria-label={`Eliminar ${item.name}`}
                      onClick={() => handleDelete(item)}
                    >
                      ✕
                    </button>
                  </div>

                  {editingId === item.id && (
                    <ItemEditor
                      item={item}
                      onSave={(changes) => saveInventory(updateItem(character.inventory, item.id, changes))}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
