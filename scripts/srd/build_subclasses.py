"""Genera src/content/srd/data/subclases-srd.json con las subclases del SRD y sus rasgos.

- 2014: texto oficial en español del SRD 5.1 (PDF de Wizards en fuentes/, CC-BY-4.0).
- 2024: traducción fiel del SRD 5.2.1 (scripts/srd/subclases-2024.json).

Uso: python3 scripts/srd/build_subclasses.py fuentes/SRD_CC_v5.1_ES.pdf
"""

import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)

from parse_subclases_srd51_es import parse  # noqa: E402

# Otros nombres con los que el jugador puede escribir la subclase (para reconocerla).
ALIASES = {
    "paladin": ["Juramento de Devoción", "Devoción", "Entrega"],
    "sorcerer": ["Linaje dracónico", "Hechicería dracónica", "Dracónico"],
    "warlock": ["El Infernal", "Patrón Infernal", "Infernal", "El Demonio"],
    "wizard": ["Escuela de Evocación", "Evocador", "Evocación"],
    "monk": ["Camino de la Mano Abierta", "Guerrero de la Mano Abierta", "Mano Abierta"],
    "barbarian": ["Berserker"],
    "bard": ["Conocimiento", "Saber"],
    "cleric": ["Vida"],
    "druid": ["Tierra"],
}

# Nivel de los rasgos cuyo texto no lo dice con la palabra "nivel N".
LEVELS_2014 = {
    ("warlock", "Lista de conjuros ampliada"): 1,
    ("cleric", "Competencia Adicional"): 1,
    ("paladin", "Principios de la Entrega"): 3,
    ("paladin", "Conjuros de juramento"): 3,
}

# Arreglos de formato del PDF: tablas leídas como un párrafo y recuadros laterales
# que se pegan al último rasgo. Solo saltos de línea o recortes, sin cambiar el texto.
CUT_FROM = {
    ("warlock", "Arrastrar por el Infierno"): " Tu Beneficio del Pacto",
    ("druid", "Santuario de la Naturaleza"): " Plantas y maderas sagradas",
    ("wizard", "Sobrecanalizar"): " Tu libro de conjuros",
    ("paladin", "Halo Sagrado"): " Romper tu juramento",
}


def spell_rows(text, header, label, rows):
    """Convierte una tabla «nivel → conjuros» del PDF en renglones con viñeta."""
    out = text.replace(header, "")
    for level, spells in rows:
        out = out.replace(f" {level} {spells}", f"\n\n• {label} {level}: {spells}.")
    return out


def fix_2014(class_id, name, text):
    cut = CUT_FROM.get((class_id, name))
    if cut and cut in text:
        text = text[: text.index(cut)]
    if (class_id, name) == ("warlock", "Lista de conjuros ampliada"):
        text = spell_rows(
            text,
            " Conjuros adicionales del Infernal Nivel de conjuro Conjuros",
            "Conjuros de nivel",
            [
                (1, "manos ardientes, orden imperiosa"),
                (2, "rayo abrasador, sordera/ceguera"),
                (3, "bola de fuego, nube apestosa"),
                (4, "escudo de fuego, muro de fuego"),
                (5, "consagrar, golpe flamígero"),
            ],
        )
    if (class_id, name) == ("paladin", "Conjuros de juramento"):
        text = spell_rows(
            text,
            " Conjuros del Juramento de Entrega Nivel de paladín Conjuros",
            "Nivel",
            [
                (3, "protección contra el bien y el mal, santuario"),
                (5, "restablecimiento menor, zona de la verdad"),
                (9, "disipar magia, señal de esperanza"),
                (13, "guardián de la fe, libertad de movimiento"),
                (17, "comunión, golpe flamígero"),
            ],
        )
    if (class_id, name) == ("druid", "Conjuros de círculo"):
        lands = re.split(
            r" (Ártico|Bosque|Costa|Desierto|Montaña|Pantano|Pradera) Nivel de druida Conjuros de círculo", text
        )
        text = lands[0]
        for land, rows in zip(lands[1::2], lands[2::2]):
            parts = re.findall(r"(\d) ([^\d]+)", rows)
            levels = "; ".join(f"nivel {level}: {spells.strip()}" for level, spells in parts)
            text += f"\n\n• {land}. {levels[0].upper()}{levels[1:]}."
    if (class_id, name) == ("sorcerer", "Ancestro Dragón"):
        table = (
            " Linaje dracónico Dragón Tipo de daño Azul Relámpago Blanco Frío Bronce Relámpago Cobre Ácido "
            "Negro Ácido Oro Fuego Oropel Fuego Plata Frío Rojo Fuego Verde Veneno"
        )
        rows = (
            "Azul: relámpago. Blanco: frío. Bronce: relámpago. Cobre: ácido. Negro: ácido. Oro: fuego. "
            "Oropel: fuego. Plata: frío. Rojo: fuego. Verde: veneno."
        )
        text = text.replace(table, f"\n\n• Dragón y tipo de daño. {rows}\n\n")
    return "\n\n".join(part.strip() for part in text.split("\n\n") if part.strip())


def level_of(class_id, name, text):
    if (class_id, name) in LEVELS_2014:
        return LEVELS_2014[(class_id, name)]
    match = re.search(r"nivel(?:es)? (\d+)", text)
    if not match:
        raise SystemExit(f"No sé el nivel de {class_id} · {name}")
    return int(match.group(1))


def build(pdf):
    result = []
    for subclass in parse(pdf):
        class_id = subclass["classId"]
        features = []
        for feature in subclass["features"]:
            text = fix_2014(class_id, feature["name"], feature["description"])
            features.append({"level": level_of(class_id, feature["name"], text), "name": feature["name"], "description": text})
        intro = subclass["intro"]
        marker = " Conjuros de dominio de la Vida Nivel de clérigo Conjuros"
        if marker in intro:
            # La tabla de conjuros de dominio queda pegada a la presentación: pasa a ser un rasgo.
            intro, table = intro.split(marker)
            rows = re.findall(r"(\d) ([^\d]+)", table)
            features.append(
                {
                    "level": 1,
                    "name": "Conjuros de dominio de la Vida",
                    "description": "\n\n".join(f"• Nivel {level}: {spells.strip()}." for level, spells in rows),
                }
            )
        features.sort(key=lambda f: f["level"])
        result.append(
            {
                "classId": class_id,
                "edition": "2014",
                "name": subclass["name"],
                "aliases": ALIASES.get(class_id, []),
                "intro": intro,
                "features": features,
            }
        )
    with open(os.path.join(HERE, "subclases-2024.json"), encoding="utf-8") as f:
        data24 = json.load(f)
    for class_id, subclass in data24.items():
        result.append(
            {
                "classId": class_id,
                "edition": "2024",
                "name": subclass["name"],
                "aliases": ALIASES.get(class_id, []),
                "intro": subclass["intro"],
                "features": subclass["features"],
            }
        )
    result.sort(key=lambda s: (s["edition"], s["classId"]))
    return result


if __name__ == "__main__":
    data = build(sys.argv[1])
    out_path = os.path.join(ROOT, "src", "content", "srd", "data", "subclases-srd.json")
    with open(out_path, "w", encoding="utf-8") as out:
        json.dump(data, out, ensure_ascii=False, indent=1)
        out.write("\n")
    print(len(data), "subclases →", os.path.relpath(out_path, ROOT))
