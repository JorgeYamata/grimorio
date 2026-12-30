"""Genera los adornos de plata de Grimorio (SVG en data URI) con aspecto metálico:
cada trazo lleva 3 capas — contorno oscuro, cuerpo con degradado de plata y un brillo fino."""
import re
from urllib.parse import quote

METAL_STOPS = (
    '<stop offset="0" stop-color="#ffffff"/>'
    '<stop offset=".18" stop-color="#c3ccd0"/>'
    '<stop offset=".36" stop-color="#f2f6f7"/>'
    '<stop offset=".55" stop-color="#7d898f"/>'
    '<stop offset=".72" stop-color="#dfe6e9"/>'
    '<stop offset="1" stop-color="#8a959b"/>'
)


def metal_defs(w, h):
    return (
        f'<defs><linearGradient id="m" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="{w}" y2="{h}">'
        + METAL_STOPS
        + "</linearGradient></defs>"
    )


def stroke3(d, w):
    """Una pieza de metal: contorno oscuro, cuerpo de plata y brillo arriba a la izquierda."""
    return (
        f'<path d="{d}" stroke="#141a1c" stroke-width="{w + 1.5:.2f}" opacity=".85"/>'
        f'<path d="{d}" stroke="url(#m)" stroke-width="{w:.2f}"/>'
        f'<path d="{d}" stroke="#ffffff" stroke-width="{max(w * 0.32, 0.35):.2f}" opacity=".75" transform="translate(-.35 -.35)"/>'
    )


def fill3(d):
    return (
        f'<path d="{d}" fill="url(#m)" stroke="#141a1c" stroke-width=".9"/>'
        f'<path d="{d}" fill="none" stroke="#ffffff" stroke-width=".4" opacity=".7" transform="translate(-.3 -.3) scale(1)"/>'
    )


CORNER_STROKES = [
    ("M8.5 34V16Q8.5 8.5 16 8.5H34", 1.1),
    ("M12 3C9 9 15 15 20 12C24 9.6 21.5 5 18.2 6.6C16.2 7.6 17 10.2 19 9.6", 1.7),
    ("M3 12C9 9 15 15 12 20C9.6 24 5 21.5 6.6 18.2C7.6 16.2 10.2 17 9.6 19", 1.7),
    ("M24 3C26.5 6.5 30.5 7 33.5 4.5M3 24C6.5 26.5 7 30.5 4.5 33.5", 1.4),
    ("M14.5 14.5C17.5 17.5 17.5 20.5 16 22.5M14.5 14.5C17.5 17.5 20.5 17.5 22.5 16", 1.2),
]
CORNER_FILLS = [
    "M9 5 13 9 9 13 5 9Z",
    ]


def corner(transform=None):
    body = "".join(stroke3(d, w) for d, w in CORNER_STROKES) + "".join(fill3(d) for d in CORNER_FILLS)
    body += '<circle cx="36.5" cy="8.5" r="1.4" fill="url(#m)" stroke="#141a1c" stroke-width=".7"/>'
    body += '<circle cx="8.5" cy="36.5" r="1.4" fill="url(#m)" stroke="#141a1c" stroke-width=".7"/>'
    t = f' transform="{transform}"' if transform else ""
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">'
        + metal_defs(48, 48)
        + f'<g fill="none" stroke-linecap="round" stroke-linejoin="round"{t}>'
        + body
        + "</g></svg>"
    )


def flourish():
    strokes = [
        ("M6 8H60M100 8H154", 1.5),
        ("M60 8C65 2 71 2 73 5.5C74.5 8 72 9.5 70.5 8M100 8C95 2 89 2 87 5.5C85.5 8 88 9.5 89.5 8", 1.4),
        ("M60 8C65 14 71 14 73 10.5M100 8C95 14 89 14 87 10.5", 1.4),
    ]
    body = "".join(stroke3(d, w) for d, w in strokes)
    gem = (
        '<path d="M80 1.5 86.5 8 80 14.5 73.5 8Z" fill="url(#m)" stroke="#141a1c" stroke-width=".9"/>'
        '<path d="M80 4.5 83.5 8 80 11.5 76.5 8Z" fill="#6fe3d2" stroke="#0b3b37" stroke-width=".5"/>'
        '<path d="M78.6 6.6 80 5.2" stroke="#ffffff" stroke-width=".6" opacity=".9"/>'
    )
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 16">'
        + metal_defs(160, 0.0001)
        + '<g fill="none" stroke-linecap="round" stroke-linejoin="round">'
        + body
        + "</g>"
        + gem
        + "</svg>"
    )


def uri(svg):
    return 'url("data:image/svg+xml,' + quote(svg, safe=" =:/,.") + '")'


def tab_gem():
    """Rombo de plata con gema aqua: marca la pestaña activa."""
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16">'
        + metal_defs(16, 16)
        + '<path d="M8 1 15 8 8 15 1 8Z" fill="url(#m)" stroke="#141a1c" stroke-width="1"/>'
        + '<path d="M8 4.5 11.5 8 8 11.5 4.5 8Z" fill="#6fe3d2" stroke="#0b3b37" stroke-width=".6"/>'
        + '<path d="M6.6 6.4 8 5" stroke="#ffffff" stroke-width=".8" opacity=".9" stroke-linecap="round"/>'
        + "</svg>"
    )


def section_rule():
    """Línea de plata con un rombo al inicio: separa el título de un panel de su contenido."""
    strokes = [("M14 6H400", 1.2)]
    body = "".join(stroke3(d, w) for d, w in strokes)
    gem = (
        '<path d="M6 1.5 10.5 6 6 10.5 1.5 6Z" fill="url(#m)" stroke="#141a1c" stroke-width=".8"/>'
        '<path d="M6 4 8 6 6 8 4 6Z" fill="#6fe3d2"/>'
    )
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 12" preserveAspectRatio="xMinYMid slice">'
        + '<defs><linearGradient id="m" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="400" y2="0">'
        + '<stop offset="0" stop-color="#f2f6f7"/><stop offset=".25" stop-color="#9aa6ab"/>'
        + '<stop offset=".6" stop-color="#6f7c82" stop-opacity=".6"/><stop offset="1" stop-color="#6f7c82" stop-opacity="0"/>'
        + "</linearGradient></defs>"
        + '<g fill="none" stroke-linecap="round">'
        + body
        + "</g>"
        + gem
        + "</svg>"
    )


def portrait_ring():
    """Aro de plata labrada para el retrato: anillo con relieve y cuatro rombos."""
    ring = (
        '<circle cx="50" cy="50" r="46.5" fill="none" stroke="#141a1c" stroke-width="7.5" opacity=".85"/>'
        '<circle cx="50" cy="50" r="46.5" fill="none" stroke="url(#m)" stroke-width="5.5"/>'
        '<circle cx="50" cy="50" r="48.6" fill="none" stroke="#ffffff" stroke-width=".7" opacity=".6"/>'
        '<circle cx="50" cy="50" r="44.2" fill="none" stroke="#141a1c" stroke-width=".9" opacity=".8"/>'
    )
    gems = ""
    for x, y in ((50, 4), (96, 50), (50, 96), (4, 50)):
        gems += (
            f'<path d="M{x} {y - 5} {x + 5} {y} {x} {y + 5} {x - 5} {y}Z" fill="url(#m)" stroke="#141a1c" stroke-width="1"/>'
            f'<path d="M{x} {y - 2.4} {x + 2.4} {y} {x} {y + 2.4} {x - 2.4} {y}Z" fill="#6fe3d2"/>'
        )
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">' + metal_defs(100, 100) + ring + gems + "</svg>"


def slot_gem(full):
    """Espacio de conjuro: gema aqua engastada en plata (lleno) o el engaste vacío (gastado)."""
    bezel = '<path d="M12 1 23 12 12 23 1 12Z" fill="url(#m)" stroke="#141a1c" stroke-width="1"/>'
    if full:
        inner = (
            '<path d="M12 5 19 12 12 19 5 12Z" fill="#3fbfae" stroke="#0b3b37" stroke-width=".7"/>'
            '<path d="M12 5 19 12 12 12Z" fill="#a6f2e7"/>'
            '<path d="M5 12 12 12 12 19Z" fill="#1f8a7e"/>'
            '<path d="M12 5 5 12 12 12Z" fill="#6fe3d2"/>'
            '<path d="M9.2 8.6 11 6.8" stroke="#ffffff" stroke-width="1" stroke-linecap="round" opacity=".9"/>'
        )
    else:
        inner = '<path d="M12 5 19 12 12 19 5 12Z" fill="#06191b" stroke="#0b0f10" stroke-width=".8"/>'
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">' + metal_defs(24, 24) + bezel + inner + "</svg>"


def block_6f():
    return f"""/* plata-6f:inicio — generado por scripts/plata-svg.py */
/* Pestaña activa: rombo de plata con gema aqua. */
.sheet-tabs a.active::after {{
  width: 14px;
  height: 14px;
  bottom: -7px;
  background: {uri(tab_gem())} center / contain no-repeat;
  transform: translateX(-50%);
  filter: drop-shadow(0 1px 2px rgb(0 0 0 / 0.6));
}}

/* Separador de plata bajo el título de cada panel. */
.panel > h2,
.panel > .section-header {{
  padding-bottom: 0.7rem;
  margin-bottom: 0.9rem;
  background: {uri(section_rule())} left bottom / 100% 12px no-repeat;
}}

/* Retrato: aro de plata labrada encima del borde. */
.portrait {{
  border-color: transparent;
}}

.portrait::after {{
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: {uri(portrait_ring())} center / 100% 100% no-repeat;
}}
/* Espacios de conjuro y de recursos: gemas engastadas en plata. */
.slot-box {{
  width: 1.85rem;
  height: 1.85rem;
  padding: 0;
  border: none;
  border-radius: 0;
  background: {uri(slot_gem(False))} center / contain no-repeat;
  transform: none;
  filter: drop-shadow(0 1px 2px rgb(0 0 0 / 0.55));
}}

.slot-box.available {{
  background: {uri(slot_gem(True))} center / contain no-repeat;
}}

.slot-box.available:hover,
.slot-box.available:focus-visible {{
  filter: drop-shadow(0 0 6px rgb(111 227 210 / 0.7));
}}
/* plata-6f:fin */"""


if __name__ == "__main__":
    path = "src/index.css"  # correr desde la carpeta del proyecto: python scripts/plata-svg.py
    s = open(path).read()
    i = s.index("/* ================= Fase 6e")
    head, tail = s[:i], s[i:]
    tl, tr = uri(corner()), uri(corner("translate(48 0) scale(-1 1)"))
    bl, br = uri(corner("translate(0 48) scale(1 -1)")), uri(corner("translate(48 48) scale(-1 -1)"))
    new_bg = (
        "  background:\n"
        f"    {tl} top left / var(--corner-size) var(--corner-size) no-repeat,\n"
        f"    {tr} top right / var(--corner-size) var(--corner-size) no-repeat,\n"
        f"    {bl} bottom left / var(--corner-size) var(--corner-size) no-repeat,\n"
        f"    {br} bottom right / var(--corner-size) var(--corner-size) no-repeat;\n"
    )
    n1 = 0  # las esquinas ahora son imágenes (public/arte/esquina-*.webp); no se reescriben
    _unused = re.subn(
        r"  background:\n    url\(.*?bottom right / var\(--corner-size\) var\(--corner-size\) no-repeat;\n",
        lambda m: new_bg,
        tail,
        count=1,
        flags=re.S,
    )
    tail, n2 = re.subn(
        r"  background: url\(\"data:image/svg\+xml,[^\"]*\"\) left center / 100% 100% no-repeat;\n",
        lambda m: f"  background: {uri(flourish())} left center / 100% 100% no-repeat;\n",
        tail,
        count=1,
    )
    tail, n3 = re.subn(r"/\* plata-6f:inicio.*?/\* plata-6f:fin \*/", lambda m: block_6f(), tail, count=1, flags=re.S)
    if n3 == 0:
        tail = tail.rstrip("\n") + "\n\n/* ================= Fase 6f: más plata ================= */\n" + block_6f() + "\n"
    print("reemplazos", n1, n2, n3)
    open(path, "w").write(head + tail)
