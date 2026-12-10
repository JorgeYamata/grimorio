import { Link } from "react-router";

const base = import.meta.env.BASE_URL;

// Primera impresión: lo que ve quien abre Grimorio sin personajes todavía.
export default function Welcome() {
  return (
    <section className="welcome">
      <picture className="welcome-art" aria-hidden="true">
        <source media="(max-width: 759px)" srcSet={`${base}arte/bienvenida-movil.webp`} />
        <img src={`${base}arte/bienvenida.webp`} alt="" width="1600" height="900" />
      </picture>
      <div className="welcome-content">
        <img className="welcome-emblem" src={`${base}arte/logo.webp`} alt="" width="96" height="96" />
        <h1 className="welcome-title">Grimorio</h1>
        <p className="welcome-tagline">
          Tus hojas de personaje de D&amp;D 5e, con reglas 2014 y 2024, aunque no haya internet.
        </p>
        <div className="welcome-actions">
          <Link to="/personaje/nuevo" className="button button-primary">
            Crear personaje
          </Link>
          <Link to="/mesas" className="button">
            Unirme a una mesa
          </Link>
        </div>
        <p className="welcome-more">
          ¿Ya tienes personajes? <Link to="/ajustes">Inicia sesión o importa una copia</Link>.
        </p>
      </div>
    </section>
  );
}
