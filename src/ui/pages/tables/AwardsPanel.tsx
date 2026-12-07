import { useEffect, useState } from "react";
import { giveAward, listTableAwards, undoAward } from "../../../cloud/awardsApi";
import { itemCategorySchema, type Character, type Currency, type ItemCategory } from "../../../models/character";
import { awardColumns, describeAward, type Award, type AwardInput } from "../../../models/awards";
import type { TableMember } from "../../../models/gameTable";
import { coinLabels, itemCategoryLabels } from "../../labels";

interface AwardsPanelProps {
  tableId: string;
  members: TableMember[];
  characters: Map<string, Character>;
  levelMode: "xp" | "milestone";
  onChange: () => void;
}

const ALL = "__all";
const coins: (keyof Currency)[] = ["cp", "sp", "ep", "gp", "pp"];

// Panel del DM: dar XP, monedas, objetos, inspiración o subidas de nivel por hito, y ver el historial.
export default function AwardsPanel({ tableId, members, characters, levelMode, onChange }: AwardsPanelProps) {
  const withCharacter = members.filter((member) => member.character_id);
  const [target, setTarget] = useState(ALL);
  const [chosenKind, setKind] = useState<AwardInput["kind"]>(levelMode === "xp" ? "xp" : "level");
  // XP y hitos dependen de la forma de subir de nivel de la mesa: si cambia, se usa la que corresponde.
  const kind: AwardInput["kind"] =
    chosenKind === "xp" && levelMode === "milestone"
      ? "level"
      : chosenKind === "level" && levelMode === "xp"
        ? "xp"
        : chosenKind;
  const [xp, setXp] = useState("");
  const [levels, setLevels] = useState("1");
  const [coinValues, setCoinValues] = useState<Partial<Record<keyof Currency, string>>>({});
  const [itemName, setItemName] = useState("");
  const [itemQuantity, setItemQuantity] = useState("1");
  const [itemWeight, setItemWeight] = useState("0");
  const [itemValue, setItemValue] = useState("0");
  const [itemCategory, setItemCategory] = useState<ItemCategory>("other");
  const [itemDescription, setItemDescription] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<Award[]>([]);
  const [historyKey, setHistoryKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    listTableAwards(tableId)
      .then((awards) => {
        if (!cancelled) setHistory(awards);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [tableId, historyKey]);

  const nameOf = (userId: string) =>
    members.find((member) => member.user_id === userId)?.display_name ?? "Jugador que salió";

  function buildInput(): AwardInput | string {
    if (kind === "xp") {
      const amount = Number(xp);
      if (!Number.isInteger(amount) || amount === 0)
        return "Escribe cuánta XP (un número entero, puede ser negativo para corregir).";
      return { kind, xp: amount, note };
    }
    if (kind === "inspiration") return { kind, amount: 1, note };
    if (kind === "level") {
      const amount = Number(levels);
      if (!Number.isInteger(amount) || amount < 1 || amount > 5) return "Sube entre 1 y 5 niveles a la vez.";
      return { kind, levels: amount, note };
    }
    if (kind === "coins") {
      const parsed: Partial<Currency> = {};
      for (const coin of coins) {
        const value = Number(coinValues[coin] || 0);
        if (!Number.isInteger(value) || value < 0) return "Las monedas deben ser números enteros positivos.";
        if (value > 0) parsed[coin] = value;
      }
      if (Object.keys(parsed).length === 0) return "Escribe cuántas monedas.";
      return { kind, coins: parsed, note };
    }
    if (itemName.trim() === "") return "El objeto necesita un nombre.";
    const quantity = Number(itemQuantity);
    if (!Number.isInteger(quantity) || quantity < 1) return "La cantidad debe ser al menos 1.";
    return {
      kind,
      note,
      item: {
        name: itemName.trim(),
        quantity,
        weight: Math.max(0, Number(itemWeight) || 0),
        value: Math.max(0, Number(itemValue) || 0),
        description: itemDescription.trim(),
        category: itemCategory,
      },
    };
  }

  async function handleGive() {
    setError("");
    setMessage("");
    const input = buildInput();
    if (typeof input === "string") return setError(input);

    const recipients = (
      target === ALL ? withCharacter : withCharacter.filter((member) => member.user_id === target)
    ).map((member) => ({ userId: member.user_id, characterId: member.character_id! }));
    if (recipients.length === 0) return setError("Nadie en la mesa tiene un personaje enlazado todavía.");

    setBusy(true);
    try {
      await giveAward(tableId, recipients, input);
      setMessage(
        `Listo: ${describeAward(awardColumns(input))} para ${recipients.length === 1 ? nameOf(recipients[0].userId) : `${recipients.length} jugadores`}. Llegará a su hoja la próxima vez que abran la app.`,
      );
      setXp("");
      setLevels("1");
      setCoinValues({});
      setItemName("");
      setItemQuantity("1");
      setItemDescription("");
      setNote("");
      setHistoryKey((key) => key + 1);
      onChange();
    } catch (giveError) {
      setError(giveError instanceof Error ? giveError.message : "No se pudo dar la recompensa.");
    } finally {
      setBusy(false);
    }
  }

  async function handleUndo(award: Award) {
    const removed = await undoAward(award.id).catch(() => false);
    setMessage(removed ? "Recompensa deshecha." : "Ya no se puede deshacer: el jugador ya la recibió.");
    setHistoryKey((key) => key + 1);
  }

  return (
    <div className="panel form">
      <h2>Dar recompensas</h2>

      {withCharacter.length === 0 ? (
        <p className="muted">
          Cuando tus jugadores enlacen un personaje, aquí podrás darles XP, inspiración, monedas y objetos.
        </p>
      ) : (
        <>
          <div className="edit-grid">
            <label className="field">
              <span>Para</span>
              <select value={target} onChange={(e) => setTarget(e.target.value)}>
                <option value={ALL}>Todos ({withCharacter.length})</option>
                {withCharacter.map((member) => (
                  <option key={member.user_id} value={member.user_id}>
                    {member.display_name}
                    {characters.get(member.user_id) ? ` · ${characters.get(member.user_id)!.name}` : ""}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Qué</span>
              <select value={kind} onChange={(e) => setKind(e.target.value as AwardInput["kind"])}>
                {levelMode === "xp" ? (
                  <option value="xp">Experiencia (XP)</option>
                ) : (
                  <option value="level">Subir de nivel (hito)</option>
                )}
                <option value="inspiration">Inspiración</option>
                <option value="coins">Monedas</option>
                <option value="item">Objeto</option>
              </select>
            </label>
          </div>

          {kind === "xp" && (
            <label className="field">
              <span>XP para cada uno</span>
              <input
                type="number"
                inputMode="numeric"
                value={xp}
                placeholder="Ej. 300"
                onChange={(e) => setXp(e.target.value)}
              />
            </label>
          )}

          {kind === "inspiration" && (
            <p className="hint">
              Cada jugador elegido gana 1 de inspiración (si ya tiene el máximo de su hoja, no se le suma más).
            </p>
          )}

          {kind === "level" && (
            <>
              <label className="field">
                <span>Niveles que sube cada uno</span>
                <input type="number" min={1} max={5} value={levels} onChange={(e) => setLevels(e.target.value)} />
              </label>
              <p className="hint">
                A cada jugador se le desbloquea "Subir de nivel" en su hoja y él elige clase, PG y mejoras.
              </p>
            </>
          )}

          {kind === "coins" && (
            <div className="edit-grid">
              {coins.map((coin) => (
                <label key={coin} className="field">
                  <span>{coinLabels[coin]}</span>
                  <input
                    type="number"
                    min={0}
                    inputMode="numeric"
                    value={coinValues[coin] ?? ""}
                    onChange={(e) => setCoinValues({ ...coinValues, [coin]: e.target.value })}
                  />
                </label>
              ))}
            </div>
          )}

          {kind === "item" && (
            <>
              <div className="edit-grid">
                <label className="field">
                  <span>Nombre *</span>
                  <input
                    value={itemName}
                    maxLength={80}
                    placeholder="Ej. Poción de curación"
                    onChange={(e) => setItemName(e.target.value)}
                  />
                </label>
                <label className="field">
                  <span>Tipo</span>
                  <select value={itemCategory} onChange={(e) => setItemCategory(e.target.value as ItemCategory)}>
                    {itemCategorySchema.options.map((category) => (
                      <option key={category} value={category}>
                        {itemCategoryLabels[category]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>Cantidad</span>
                  <input type="number" min={1} value={itemQuantity} onChange={(e) => setItemQuantity(e.target.value)} />
                </label>
                <label className="field">
                  <span>Peso (lb c/u)</span>
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    value={itemWeight}
                    onChange={(e) => setItemWeight(e.target.value)}
                  />
                </label>
                <label className="field">
                  <span>Valor (po c/u)</span>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={itemValue}
                    onChange={(e) => setItemValue(e.target.value)}
                  />
                </label>
              </div>
              <label className="field">
                <span>Descripción</span>
                <textarea rows={2} value={itemDescription} onChange={(e) => setItemDescription(e.target.value)} />
              </label>
            </>
          )}

          <label className="field">
            <span>Nota (opcional)</span>
            <input
              value={note}
              maxLength={200}
              placeholder="Ej. Por derrotar a los goblins"
              onChange={(e) => setNote(e.target.value)}
            />
          </label>

          {error && <p className="field-error">{error}</p>}
          {message && <p className="level-up-banner">{message}</p>}

          <div className="form-actions">
            <button type="button" className="button button-primary" disabled={busy} onClick={() => void handleGive()}>
              {busy ? "Dando…" : "Dar"}
            </button>
          </div>
        </>
      )}

      {history.length > 0 && (
        <>
          <h3>Historial</h3>
          <ul className="award-history">
            {history.map((award) => (
              <li key={award.id}>
                <div>
                  <strong>{describeAward(award)}</strong> → {nameOf(award.user_id)}
                  {award.note && <span className="muted"> · {award.note}</span>}
                  <p className="hint">
                    {new Date(award.created_at).toLocaleString("es-MX")} ·{" "}
                    {award.claimed_at ? "✓ recibida" : "pendiente (llega cuando el jugador abra la app)"}
                  </p>
                </div>
                {!award.claimed_at && (
                  <button type="button" className="button small" onClick={() => void handleUndo(award)}>
                    Deshacer
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
