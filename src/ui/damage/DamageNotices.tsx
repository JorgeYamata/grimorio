import { Link } from "react-router";
import { dismissNotice, undoNotice, useDamageNotices } from "./damageFeed";

// Avisos del daño que mandó el DM y que ya se restó de la hoja.
export default function DamageNotices() {
  const notices = useDamageNotices();
  if (notices.length === 0) return null;
  return (
    <div className="damage-notices" role="status" aria-live="polite">
      {notices.map((notice) => (
        <div key={notice.id} className={notice.hpAfter === 0 ? "damage-notice down" : "damage-notice"}>
          <p>
            {notice.text}{" "}
            <strong>
              PG {notice.before.hpCurrent} → {notice.hpAfter}/{notice.hpMax}
            </strong>
            {notice.hpAfter === 0 && " ¡Caes inconsciente!"}
          </p>
          <div className="damage-notice-actions">
            <Link
              to={`/personaje/${notice.characterId}`}
              className="button small"
              onClick={() => dismissNotice(notice.id)}
            >
              Ver hoja
            </Link>
            <button type="button" className="button small" onClick={() => void undoNotice(notice.id)}>
              Deshacer
            </button>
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
