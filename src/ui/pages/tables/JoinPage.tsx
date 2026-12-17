import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router";
import { useCloudState } from "../../../cloud/cloudSync";
import { joinGameTable, peekGameTable, type TablePreview } from "../../../cloud/tablesApi";
import {
  clearPendingInvite,
  formatInviteCode,
  isValidInviteCode,
  normalizeInviteCode,
  readTableName,
  saveTableName,
  savePendingInvite,
  tableEditionLabel,
} from "../../../models/gameTable";
import { useOnlineStatus } from "../../pwa/connection";

// Se llega aquí desde el enlace de invitación que el DM manda por WhatsApp: …/#/unirse/ABC123
export default function JoinPage() {
  const { code: rawCode = "" } = useParams();
  const code = normalizeInviteCode(rawCode);
  const cloud = useCloudState();
  const online = useOnlineStatus();
  const valid = isValidInviteCode(code);
  const signedIn = Boolean(cloud.userId);

  // Sin sesión: se guarda el código para que en Mesas ya aparezca escrito después de entrar.
  useEffect(() => {
    if (valid && !signedIn) savePendingInvite(code);
  }, [valid, signedIn, code]);

  if (!valid) {
    return (
      <Notice title="Invitación no válida">
        <p>El enlace está incompleto. Pídele a tu DM que te lo mande otra vez, o escribe su código en Mesas.</p>
        <Link to="/mesas" className="button">
          Ir a Mesas
        </Link>
      </Notice>
    );
  }
  if (cloud.status === "disabled") {
    return <Notice title="Invitación a una mesa">La nube no está configurada en esta versión.</Notice>;
  }
  if (!signedIn) {
    return (
      <Notice title="Te invitaron a una mesa">
        <p>
          Para unirte necesitas una cuenta (es gratis). Entra en <strong>Ajustes → Cuenta y nube</strong> y después
          vuelve a tocar el enlace de tu DM, o ve a Mesas: el código {formatInviteCode(code)} ya estará escrito.
        </p>
        <Link to="/ajustes" className="button button-primary">
          Iniciar sesión
        </Link>
      </Notice>
    );
  }
  if (!online) {
    return (
      <Notice title="Te invitaron a una mesa">Las mesas necesitan internet. Conéctate y vuelve a intentarlo.</Notice>
    );
  }
  return <JoinInvite code={code} defaultName={readTableName(cloud.email?.split("@")[0] ?? "")} />;
}

function JoinInvite({ code, defaultName }: { code: string; defaultName: string }) {
  const navigate = useNavigate();
  // undefined = cargando; null = el código ya no existe; "unknown" = no se pudo revisar (falta el SQL)
  const [preview, setPreview] = useState<TablePreview | null | "unknown" | undefined>(undefined);
  const [name, setName] = useState(defaultName);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    peekGameTable(code)
      .then((result) => {
        if (!cancelled) setPreview(result);
      })
      .catch(() => {
        if (!cancelled) setPreview("unknown");
      });
    return () => {
      cancelled = true;
    };
  }, [code]);

  if (preview === undefined) return <p className="muted">Revisando la invitación…</p>;

  // Ya estás dentro (o eres el DM): directo a la mesa.
  if (preview !== null && preview !== "unknown" && (preview.isDm || preview.isMember)) {
    clearPendingInvite();
    return <Navigate to={`/mesa/${preview.id}`} replace />;
  }

  if (preview === null) {
    return (
      <Notice title="Esta invitación ya no sirve">
        <p>
          No hay ninguna mesa con el código {formatInviteCode(code)}. Puede que tu DM lo haya cambiado: pídele el nuevo.
        </p>
        <Link to="/mesas" className="button">
          Ir a Mesas
        </Link>
      </Notice>
    );
  }

  async function handleJoin() {
    if (name.trim() === "") return setError("Escribe cómo te verán en la mesa.");
    setBusy(true);
    try {
      const tableId = await joinGameTable(code, name);
      saveTableName(name);
      clearPendingInvite();
      navigate(`/mesa/${tableId}`, { replace: true });
    } catch (joinError) {
      setError(joinError instanceof Error ? joinError.message : "No se pudo unir.");
      setBusy(false);
    }
  }

  return (
    <section>
      <h1>Te invitaron a una mesa</h1>
      <form
        className="panel form join-invite"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void handleJoin();
        }}
      >
        {preview === "unknown" ? (
          <h2>Mesa con el código {formatInviteCode(code)}</h2>
        ) : (
          <>
            <h2>{preview.name}</h2>
            <p>
              DM: <strong>{preview.dmName}</strong> ·{" "}
              <span className={`edition-badge edition-${preview.edition}`}>
                Reglas {tableEditionLabel(preview.edition)}
              </span>
            </p>
          </>
        )}
        <label className="field">
          <span>Tu nombre en la mesa</span>
          <input value={name} maxLength={40} autoFocus onChange={(e) => setName(e.target.value)} />
        </label>
        {error && <p className="field-error">{error}</p>}
        <div className="form-actions">
          <button type="submit" className="button button-primary" disabled={busy}>
            {busy ? "Uniéndote…" : "Unirme a la mesa"}
          </button>
          <Link to="/mesas" className="button">
            Ahora no
          </Link>
        </div>
        <p className="hint">Después eliges con qué personaje juegas. Tu DM podrá ver esa hoja, pero no cambiarla.</p>
      </form>
    </section>
  );
}

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h1>{title}</h1>
      <div className="panel placeholder">{children}</div>
    </section>
  );
}
