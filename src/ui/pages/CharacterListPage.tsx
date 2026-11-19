import { Link } from "react-router";
import { mockCharacters } from "../../data/mockCharacters";

export default function CharacterListPage() {
  return (
    <section>
      <div className="page-title">
        <h1>Mis personajes</h1>
        <Link to="/personaje/nuevo" className="button">
          + Nuevo personaje
        </Link>
      </div>

      <ul className="card-grid">
        {mockCharacters.map((character) => (
          <li key={character.id}>
            <Link to={`/personaje/${character.id}`} className="card character-card">
              <span className={`edition-badge edition-${character.edition}`}>
                {character.edition}
              </span>
              <h2>{character.name}</h2>
              <p>
                {character.species} · {character.className} · Nivel {character.level}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}