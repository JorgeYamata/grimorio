import { useState } from "react";
import { useCloudState } from "../../cloud/cloudSync";
import type { Character, InventoryItem } from "../../models/character";
import { chargeOptions, recharge, scaledDice, spendUse } from "../../rules/core/itemUses";
import { roll } from "../dice/diceStore";
import { abilityLabels, damageTypeLabels } from "../labels";
import { useOnlineStatus } from "../pwa/connection";

interface ItemUseButtonsProps {
  character: Character;
  item: InventoryItem;
  onSave: (item: InventoryItem) => unknown;
}

// Botones de una varita o poción: gasta la carga (o la unidad) y tira los dados en el mismo toque.
export default function ItemUseButtons({ character, item, onSave }: ItemUseButtonsProps) {
  const cloud = useCloudState();
  const online = useOnlineStatus() && cloud.userId !== null;
  const [chosen, setChosen] = useState<Record<number, number>>({});

  if (item.uses.length === 0 && !item.rechargeDice) return null;

  return (
    <div className="item-uses">
      {item.uses.map((use, index) => {
        const options = chargeOptions(item, use);
        const charges = chosen[index] ?? options[0] ?? use.cost;
        const dice = scaledDice(use.dice, use.perCharge, Math.max(0, charges - use.cost));
        const needsAttunement = item.requiresAttunement && !item.attuned; // sin sintonía no funciona
        const available = !needsAttunement && (item.charges ? options.length > 0 : item.quantity > 0);
        const what =
          use.kind === "healing"
            ? "curación"
            : `daño${use.damageType ? ` de ${damageTypeLabels[use.damageType]}` : ""}${
                use.save
                  ? ` · salvación de ${abilityLabels[use.save.ability].long} CD ${use.save.dc}${use.save.half ? " (mitad si la supera)" : ""}`
                  : ""
              }`;
        return (
          <span key={index} className="item-use">
            <button
              type="button"
              className="roll-button"
              disabled={!available}
              title={needsAttunement ? "Sintonízala primero" : undefined}
              onClick={() => {
                const next = spendUse(item, charges);
                if (!next) return;
                void onSave(next);
                void roll({ formula: dice, label: `${item.name}: ${use.label} (${what})`, character, online });
              }}
            >
              {use.kind === "healing" ? "💚" : "✨"} {use.label} {dice}
              {use.save && ` · CD ${use.save.dc}`}
            </button>
            {options.length > 1 && (
              <select
                className="small-select"
                value={charges}
                aria-label={`Cargas para ${use.label}`}
                onChange={(event) => setChosen({ ...chosen, [index]: Number(event.target.value) })}
              >
                {options.map((count) => (
                  <option key={count} value={count}>
                    {count} {count === 1 ? "carga" : "cargas"}
                  </option>
                ))}
              </select>
            )}
          </span>
        );
      })}
      {item.rechargeDice && item.charges && (
        <button
          type="button"
          className="button small"
          disabled={item.charges.current >= item.charges.max}
          title="Al amanecer: tira y recupera esas cargas (sin pasar del máximo)"
          onClick={() =>
            void roll({
              formula: item.rechargeDice!,
              label: `${item.name}: recarga al amanecer`,
              character,
              online,
            }).then((result) => {
              if (result) void onSave(recharge(item, result.result.total));
            })
          }
        >
          🌅 Recargar ({item.rechargeDice})
        </button>
      )}
    </div>
  );
}
