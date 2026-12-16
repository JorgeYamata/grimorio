"""Extrae los hechizos del SRD 5.1 oficial en español (PDF de Wizards, CC-BY-4.0).

Uso: python3 scripts/srd/parse_srd51_es.py fuentes/SRD_CC_v5.1_ES.pdf salida.json

Necesita PyMuPDF (pip install pymupdf). El PDF no se sube a Git: va en fuentes/.
"""

import json
import re
import sys

import pymupdf

SCHOOLS = {
    "Abjuración": "abjuration",
    "Adivinación": "divination",
    "Conjuración": "conjuration",
    "Encantamiento": "enchantment",
    "Evocación": "evocation",
    "Ilusión": "illusion",
    "Ilusionismo": "illusion",
    "Nigromancia": "necromancy",
    "Transmutación": "transmutation",
}
SCHOOL_RE = re.compile(
    r"^(" + "|".join(SCHOOLS) + r") (?:nivel (\d)( \(ritual\))?|\(truco\)( \(ritual\))?)$"
)
FIELDS = ["Tiempo de lanzamiento:", "Alcance:", "Componentes:", "Duración:"]


def page_lines(page, split_sizes=False):
    """Líneas de una página en orden de lectura (columna izquierda y luego derecha).

    split_sizes=True no une en un renglón trozos de distinto tamaño de letra (encabezado + texto).
    """
    out = []
    width = page.rect.width
    for block_index, block in enumerate(page.get_text("dict")["blocks"]):
        for line_index, line in enumerate(block.get("lines", [])):
            text = "".join(span["text"] for span in line["spans"])
            if not text.strip():
                continue
            x0, y0 = line["bbox"][0], line["bbox"][1]
            if y0 > 735:  # pie de página
                continue
            span = line["spans"][0]
            out.append(
                {
                    "col": 0 if x0 < width / 2 else 1,
                    "by": block["bbox"][1],
                    "li": line_index,
                    "y": y0,
                    "x": x0,
                    "text": text,
                    "font": span["font"],
                    "size": round(span["size"], 1),
                }
            )
    # Orden: columna, bloque (de arriba abajo) y renglón dentro del bloque.
    out.sort(key=lambda l: (l["col"], l["by"], l["li"], l["x"]))
    # Une los trozos que comparten renglón (mismo y en la misma columna).
    merged = []
    for line in out:
        if (
            merged
            and merged[-1]["col"] == line["col"]
            and abs(merged[-1]["y"] - line["y"]) < 2.5
            and (not split_sizes or merged[-1]["size"] == line["size"])
        ):
            merged[-1]["text"] += line["text"]
        else:
            merged.append(dict(line))
    return merged


def find_start(doc):
    for index, page in enumerate(doc):
        for line in page_lines(page):
            if line["text"].strip() == "Descripciones de conjuros":
                return index
    raise SystemExit("No encontré 'Descripciones de conjuros'")


def clean(text):
    text = text.replace("­", "").replace("‑", "-")
    text = re.sub(r"\s+", " ", text).strip()
    text = re.sub(r"(\d) m2\b", r"\1 m²", text)
    return re.sub(r"(\d) m3\b", r"\1 m³", text)


def join_paragraphs(lines):
    """Une renglones en párrafos. lines = [(texto, x)].

    Un párrafo nuevo empieza con sangría (espacio inicial), con viñeta o con
    "A niveles superiores.". Las viñetas tienen sangría francesa: un renglón sin
    viñeta que no está sangrado después de una viñeta es un párrafo nuevo.
    """
    paragraphs = []
    bullet_x = None
    for raw, x in lines:
        text = raw.strip()
        if not text:
            continue
        is_bullet = text.startswith("\u2022")
        starts_new = raw.startswith(" ") or is_bullet or not paragraphs
        if text.startswith("A niveles superiores."):
            starts_new = True
        if bullet_x is not None and not is_bullet and x < bullet_x + 3:
            starts_new = True
        if starts_new:
            paragraphs.append(text)
            bullet_x = x if is_bullet else None
        else:
            prev = paragraphs[-1]
            # Palabra cortada con guion al final del renglón.
            if prev.endswith("-") and not prev.endswith(" -"):
                paragraphs[-1] = prev[:-1] + text
            else:
                paragraphs[-1] = prev + " " + text
    return [clean(p) for p in paragraphs]


def parse(path):
    doc = pymupdf.open(path)
    start = find_start(doc)
    lines = []
    for page in doc.pages(start, len(doc)):
        lines.extend(page_lines(page))

    spells = []
    current = None
    i = 0
    started = False
    while i < len(lines):
        line = lines[i]
        text = line["text"].strip()
        if text == "Descripciones de conjuros":
            started = True
            i += 1
            continue
        if not started:
            i += 1
            continue
        # Encabezado grande: se acabó el capítulo de conjuros.
        if line["size"] > 12.5 and current is not None:
            break
        nxt = lines[i + 1]["text"].strip() if i + 1 < len(lines) else ""
        if line["size"] >= 11.5 and SCHOOL_RE.match(nxt):
            if current:
                spells.append(current)
            match = SCHOOL_RE.match(nxt)
            current = {
                "name": clean(text),
                "school": SCHOOLS[match.group(1)],
                "level": int(match.group(2)) if match.group(2) else 0,
                "ritual": bool(match.group(3) or match.group(4)),
                "fields": {},
                "body": [],
            }
            i += 2
            continue
        if current is None:
            i += 1
            continue
        field = next((f for f in FIELDS if text.startswith(f)), None)
        if field and "Bold" in line["font"]:
            current["fields"][field] = text[len(field):].strip()
            current["_last"] = field
        elif "_last" in current and current["_last"] != "Duración:" and not current["body"] and "Bold" not in line["font"] and not line["text"].startswith(" ") and len(current["fields"]) < 4:
            # Continuación de un campo largo (componentes materiales).
            current["fields"][current["_last"]] += " " + text
        else:
            # x relativo al margen de su columna (para la sangría francesa de las viñetas).
            current["body"].append((line["text"], line["x"] - (57.6 if line["col"] == 0 else 328.6)))
        i += 1
    if current:
        spells.append(current)

    result = []
    for spell in spells:
        paragraphs = join_paragraphs(spell["body"])
        higher = ""
        rest = []
        for p in paragraphs:
            if p.startswith("A niveles superiores."):
                higher = p[len("A niveles superiores."):].strip()
            else:
                rest.append(p)
        f = spell["fields"]
        components = clean(f.get("Componentes:", ""))
        duration = clean(f.get("Duración:", ""))
        material = ""
        m = re.search(r"M \((.*)\)\s*$", components)
        if m:
            material = m.group(1)
        result.append(
            {
                "name": spell["name"],
                "school": spell["school"],
                "level": spell["level"],
                "ritual": spell["ritual"],
                "castingTime": clean(f.get("Tiempo de lanzamiento:", "")),
                "range": clean(f.get("Alcance:", "")),
                "components": {
                    "verbal": bool(re.match(r"^V\b", components)),
                    "somatic": bool(re.search(r"(^|, )S\b", components)),
                    "material": bool(re.search(r"(^|, )M\b", components)),
                    "materialDescription": material,
                },
                "duration": duration,
                "concentration": duration.lower().startswith("concentración"),
                "description": "\n\n".join(rest),
                "higherLevels": higher,
            }
        )
    return result


if __name__ == "__main__":
    data = parse(sys.argv[1])
    with open(sys.argv[2], "w", encoding="utf-8") as out:
        json.dump(data, out, ensure_ascii=False, indent=1)
    print(len(data), "hechizos")
