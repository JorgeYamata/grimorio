import { Link } from "react-router";
import { canUndo, dismissNotice, undoNotice, useDamageNotices } from "./notices";

// Avisos del daño que mandó el DM y que ya se restó de la hoja.
export default function DamageNotices() {
  const notices = useDamageNotices();
  if (notices.length === 0) return null;
  return (
    <div className="damage-notices" role="status" aria-live="polite">
      {notices.map((notice) => (
        <div
          key={notice.id}
          className={["damage-notice", notice.kind, notice.kind === "damage" && notice.hpAfter === 0 ? "down" : ""]
            .filter(Boolean)
            .join(" ")}
        >
          <p>
            {notice.text}
            {notice.before && (
              <>
                {" "}
                <strong>
                  PG {notice.before.hpCurrent} → {notice.hpAfter}/{notice.hpMax}
                </strong>
                {notice.kind === "damage" && notice.hpAfter === 0 && " ¡Caes inconsciente!"}
              </>
            )}
          </p>
          <div className="damage-notice-actions">
            {notice.characterId && (
              <Link
                to={`/personaje/${notice.characterId}`}
                className="button small"
                onClick={() => dismissNotice(notice.id)}
              >
                Ver hoja
              </Link>
            )}
            {canUndo(notice) && (
              <button type="button" className="button small" onClick={() => void undoNotice(notice.id)}>
                Deshacer
              </button>
            )}
            <button
              type="button"
              className="button small"
              aria-label="Cerrar aviso"
              onClick={() => dismissNotice(notice.id)}
            >
              ✕
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
