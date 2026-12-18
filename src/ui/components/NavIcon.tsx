// Iconos de la navegación (trazos finos dorados, dibujados a mano en SVG).
type NavIconName = "characters" | "tables" | "catalog" | "settings" | "bestiary";

const paths: Record<NavIconName, string[]> = {
  characters: ["M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z", "M4.5 21c.8-3.8 3.8-6 7.5-6s6.7 2.2 7.5 6"],
  tables: ["M4 9h16", "M5.5 9 7 20", "M18.5 9 17 20", "M3 9c0-2 4-4 9-4s9 2 9 4", "M9 13h6"],
  catalog: [
    "M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4z",
    "M5 17a3 3 0 0 1 3-3h11",
    "M10 7.5l1.2 1.8 2-.3-1 1.7 1 1.7-2-.3L10 14l-.2-2.1",
  ],
  bestiary: [
    "M5 3.5 8 8",
    "M19 3.5 16 8",
    "M6 11c0-2.2 2.7-3.5 6-3.5s6 1.3 6 3.5v2.5c0 3.3-2.7 6.5-6 6.5s-6-3.2-6-6.5z",
    "M9.5 12.5h.01",
    "M14.5 12.5h.01",
    "M10 16.2l1 1.4 1-1.4 1 1.4 1-1.4",
  ],
  settings: [
    "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
    "M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z",
  ],
};

export default function NavIcon({ name }: { name: NavIconName }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
