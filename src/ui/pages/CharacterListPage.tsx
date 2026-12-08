import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { Link } from "react-router";
import { normalizeText } from "../../content/spellFilters";
import { listCharacters } from "../../db/characterRepository";
import EmptyState from "../components/EmptyState";
import Portrait from "../components/Portrait";
import { characterSubtitle } from "../labels";

export default function CharacterListPage() {
  // useLiveQuery vuelve a leer automáticamente cuando cambia la base de datos.
  const characters = useLiveQuery(listCharacters, []);
  const [search, setSearch] = useState("");

  const query = normalizeText(search);
  const shown = (characters ?? []).filter(
    (character) => query === "" || normalizeText(`${character.name} ${characterSubtitle(character)}`).includes(query),
  );

  return (
    <section>
      <div className="page-title">
        <h1>Mis personajes</h1>
        <Link to="/personaje/nuevo" className="button button-primary">
          + Nuevo
        </Link>
      </div>

      {characters === undefined ? (
        <p className="muted">Cargando personajes…</p>
      ) : characters.length === 0 ? (
        <EmptyState
          image="vacio-personajes.webp"
          title="Aún no tienes personajes"
          action={
            <Link to="/personaje/nuevo" className="button button-primary">
              Crear mi primer personaje
            </Link>
          }
        >
          <p>Crea uno con dados, compra de puntos o el conjunto estándar.</p>
          <p className="muted">
            ¿Ya tienes personajes en otro dispositivo? Inicia sesión o importa una copia en{" "}
            <Link to="/ajustes">Ajustes</Link>.
          </p>
        </EmptyState>
      ) : (
        <>
          {characters.length > 3 && (
            <input
              type="search"
              className="list-search"
              placeholder="Buscar por nombre, clase o especie"
              aria-label="Buscar personaje"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          )}
          {shown.length === 0 && <p className="muted">Ningún personaje coincide con «{search}».</p>}
          <ul className="character-list">
            {shown.map((character) => {
              const { hpCurrent, hpMax } = character.combat;
              const percent = hpMax > 0 ? Math.max(0, Math.min(100, (hpCurrent / hpMax) * 100)) : 0;
              return (
                <li key={character.id}>
                  <Link to={`/personaje/${character.id}`} className="card character-card">
                    <Portrait character={character} />
                    <span className="character-card-body">
                      <span className="character-card-name">{character.name}</span>
                      <span className="character-card-subtitle">{characterSubtitle(character)}</span>
                      <span className="hp-bar" aria-hidden="true">
                        <span style={{ width: `${percent}%` }} />
                      </span>
                      <span className="character-card-footer">
                        <span>
                          PG {hpCurrent} / {hpMax}
                        </span>
                        <span className={`edition-badge edition-${character.edition}`}>Reglas {character.edition}</span>
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
