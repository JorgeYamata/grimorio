"""Lee los monstruos del SRD 5.1 en español (PDF oficial de Wizards, CC-BY-4.0).

Uso: python3 scripts/srd/parse_monstruos_srd51_es.py fuentes/SRD_CC_v5.1_ES.pdf salida.json

El PDF tiene cada bloque de estadísticas con un formato fijo:
  nombre (Calibri-Bold 12) · tamaño, tipo y alineamiento (Calibri-Italic 10)
  campos con etiqueta en negritas ("Clase de Armadura:", "Puntos de golpe:", ...)
  FUE DES CON INT SAB CAR y debajo los seis valores
  rasgos y acciones: nombre en negrita cursiva (en acciones legendarias, solo negrita)
  secciones: "Acciones", "Reacciones", "Acciones legendarias" (Calibri-Bold 11)
"""

import json
import re
import sys

import pymupdf

# Páginas (base 0) con bloques de monstruos: Monstruos A–Z, Criaturas diversas y PNJ.
PAGE_RANGES = [(281, 388), (396, 427), (427, 437)]
COLUMN_SPLIT = 320

FIELDS = {
    "Vulnerabilidad a daño": "vulnerabilities",
    "Resistencia a daño": "resistances",
    "Inmunidad a daño": "immunities",
    "Inmunidad a estados": "conditionImmunities",
    "Vulnerabilidades a daño": "vulnerabilities",
    "Resistencias a daño": "resistances",
    "Inmunidades a daño": "immunities",
    "Resistencias al daño": "resistances",
    "Clase de Armadura": "ac",
    "Puntos de golpe": "hp",
    "Velocidad": "speed",
    "Tiradas de salvación": "saves",
    "Habilidades": "skills",
    "Vulnerabilidades al daño": "vulnerabilities",
    "Resistencias al daño": "resistances",
    "Inmunidades al daño": "immunities",
    "Inmunidades a estados": "conditionImmunities",
    "Sentidos": "senses",
    "Idiomas": "languages",
    "Desafío": "challenge",
}
SECTIONS = {"Acciones": "actions", "Reacciones": "reactions", "Acciones legendarias": "legendary"}
SPELL_LINE = re.compile(r"^(Trucos|Nivel \d|A voluntad|\d+/día|\d+\.º nivel)")


def clean(text):
    text = text.replace("\u00ad", "").replace("\u2010", "-")
    text = re.sub(r"\s+", " ", text)
    return text.strip()


def page_lines(page, page_index):
    """Líneas de la página con sus spans, en orden de lectura (columna izquierda, luego derecha)."""
    lines = []
    for block in page.get_text("dict")["blocks"]:
        for line in block.get("lines", []):
            spans = [s for s in line["spans"] if s["text"]]
            while spans and not spans[0]["text"].strip():  # espacios sueltos al inicio
                spans = spans[1:]
            if not spans:
                continue
            text = "".join(s["text"] for s in spans)
            x0, y0 = line["bbox"][0], line["bbox"][1]
            if y0 > 735:  # pie de página
                continue
            lines.append(
                {
                    "page": page_index,
                    "col": 0 if x0 < COLUMN_SPLIT else 1,
                    "x": x0 - (57.6 if x0 < COLUMN_SPLIT else 328.6),
                    "y": y0,
                    "spans": spans,
                    "text": text,
                    "font": spans[0]["font"],
                    "size": round(spans[0]["size"], 1),
                }
            )
    lines.sort(key=lambda l: (l["col"], round(l["y"])))
    return lines


def is_monster_name(line, following):
    if not (line["font"] == "Calibri-Bold" and 11.5 <= line["size"] <= 12.5):
        return False
    nxt = following[0] if following else None
    return bool(nxt and nxt["font"] == "Calibri-Italic" and nxt["size"] == 10.0 and "," in nxt["text"])


class Entry:
    def __init__(self, name):
        self.name = name
        self.paragraphs = [""]

    def add(self, text, new_paragraph=False):
        if new_paragraph and self.paragraphs[-1].strip():
            self.paragraphs.append("")
        self.paragraphs[-1] += " " + text

    def to_json(self):
        paras = [clean(p) for p in self.paragraphs if clean(p)]
        return {"name": clean(self.name).rstrip("."), "text": "\n\n".join(paras)}


def parse(pdf_path):
    doc = pymupdf.open(pdf_path)
    lines = []
    for start, end in PAGE_RANGES:
        for i in range(start, end):
            lines.extend(page_lines(doc[i], i))

    monsters = []
    current = None
    field = None
    section = None
    entry = None

    def finish():
        nonlocal current, entry
        if current:
            if entry:
                current[section or "traits"].append(entry.to_json())
            monsters.append(current)
        current, entry = None, None

    for index, line in enumerate(lines):
        text = line["text"]
        stripped = text.strip()
        if not stripped:
            continue
        following = [l for l in lines[index + 1 : index + 3] if l["text"].strip()]

        # Títulos grandes (grupos, letras, apéndices) cierran el monstruo actual.
        if line["size"] >= 13.5:
            finish()
            continue

        if is_monster_name(line, following):
            finish()
            current = {
                "name": clean(stripped),
                "meta": "",
                "abilities": [],
                "traits": [],
                "actions": [],
                "reactions": [],
                "legendary": [],
                "legendaryIntro": "",
                "page": line["page"] + 1,
            }
            field, section, entry = None, None, None
            continue

        if not current:
            continue

        if not current["meta"] and line["font"] == "Calibri-Italic":
            current["meta"] = clean(stripped)
            continue

        # Cabecera de características (se ignora) y la fila de valores "21 (+5) 9 (−1) …".
        if stripped.replace(" ", "") in ("FUE", "DES", "CON", "INT", "SAB", "CAR", "FUEDESCONINTSABCAR"):
            continue
        # (a veces viene partida en dos líneas: se juntan hasta tener las seis)
        values = re.findall(r"(\d+)\s*\([+−–-]\s*\d+\)", stripped)
        if values and len(current["abilities"]) < 6 and line["font"] == "Calibri" and re.fullmatch(
            r"(\d+\s*\([+−–-]\s*\d+\)\s*)+", stripped
        ):
            current["abilities"] += [int(v) for v in values]
            field = None
            continue

        first = line["spans"][0]
        first_text = first["text"].strip()

        # Campos con etiqueta ("Clase de Armadura: 17").
        label = first_text.rstrip(":").strip()
        if first["font"] == "Calibri-Bold" and first_text.endswith(":") and label in FIELDS:
            field = FIELDS[label]
            current[field] = clean("".join(s["text"] for s in line["spans"][1:]))
            continue

        # Secciones.
        if line["font"] == "Calibri-Bold" and 10.5 <= line["size"] <= 11.5 and clean(stripped) in SECTIONS:
            if entry:
                current[section or "traits"].append(entry.to_json())
                entry = None
            section = SECTIONS[clean(stripped)]
            field = None
            continue

        # Nombre de un rasgo o acción.
        bold_name = first["font"] == "Calibri-BoldItalic" or (
            first["font"] == "Calibri-Bold" and first_text.endswith(".") and ("challenge" in current or section)
        )
        if bold_name and first_text:
            if entry:
                current[section or "traits"].append(entry.to_json())
            field = None
            # El nombre son los spans en negrita (puede traer "(3/día)" en otro span).
            name_parts, rest_index = [], 0
            for rest_index, span in enumerate(line["spans"]):
                if "Bold" in span["font"]:
                    name_parts.append(span["text"])
                else:
                    break
            else:
                rest_index = len(line["spans"])
            entry = Entry("".join(name_parts))
            entry.add("".join(s["text"] for s in line["spans"][rest_index:]))
            continue

        # Continuación.
        if field and not entry and section is None:
            current[field] += " " + clean(stripped)
            continue
        if section == "legendary" and entry is None:
            current["legendaryIntro"] += " " + stripped
            continue
        if entry:
            new_para = text.startswith(" ") or bool(SPELL_LINE.match(stripped)) or stripped.startswith("•")
            entry.add(stripped, new_paragraph=new_para)

    finish()
    for monster in monsters:
        monster["legendaryIntro"] = clean(monster["legendaryIntro"])
        for key in FIELDS.values():
            if key in monster:
                monster[key] = clean(monster[key])
    return monsters


if __name__ == "__main__":
    data = parse(sys.argv[1])
    with open(sys.argv[2], "w", encoding="utf-8") as out:
        json.dump(data, out, ensure_ascii=False, indent=1)
    print(len(data), "monstruos")
