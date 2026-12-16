"""Extrae los rasgos de las subclases del SRD 5.1 oficial en español (PDF de Wizards, CC-BY-4.0).

En el PDF, el nombre de la subclase va en Calibri 14, cada rasgo en Calibri 12 y el texto en Cambria 10.
Uso: python3 scripts/srd/parse_subclases_srd51_es.py fuentes/SRD_CC_v5.1_ES.pdf salida.json
"""

import json
import os
import sys

import pymupdf

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from parse_srd51_es import clean, join_paragraphs, page_lines  # noqa: E402

# Nombre de la subclase en el PDF → clase.
SUBCLASSES = {
    "Senda del Berserker": "barbarian",
    "Colegio del Conocimiento": "bard",
    "Dominio de la Vida": "cleric",
    "Círculo de la Tierra": "druid",
    "Campeón": "fighter",
    "Camino de la Mano Abierta": "monk",
    "Juramento de Entrega": "paladin",
    "Cazador": "ranger",
    "Ladrón": "rogue",
    "Linaje Dracónico": "sorcerer",
    "El Infernal": "warlock",
    "Escuela de Evocación": "wizard",
}


def parse(path):
    doc = pymupdf.open(path)
    lines = []
    # Las clases están en las primeras ~120 páginas, antes del capítulo de conjuros.
    for page in doc.pages(0, 130):
        lines.extend(page_lines(page, split_sizes=True))

    result = []
    current = None
    feature = None
    for line in lines:
        text = line["text"].strip()
        size = line["size"]
        # Los encabezados van en Calibri normal (Calibri-Bold son títulos de tablas).
        is_calibri = line["font"] == "Calibri"
        if is_calibri and size >= 13.5:
            # Encabezado grande: empieza una subclase o se acaba la que estaba abierta.
            if current:
                result.append(current)
                current = None
            if text in SUBCLASSES and not any(r["name"] == text for r in result):
                current = {"classId": SUBCLASSES[text], "name": text, "intro": [], "features": []}
                feature = None
            continue
        if current is None:
            continue
        if is_calibri and 11.5 <= size < 13.5:
            feature = {"name": clean(text), "body": []}
            current["features"].append(feature)
            continue
        x = line["x"] - (57.6 if line["col"] == 0 else 328.6)
        (feature["body"] if feature else current["intro"]).append((line["text"], x))
    if current:
        result.append(current)

    for subclass in result:
        subclass["intro"] = "\n\n".join(join_paragraphs(subclass["intro"]))
        for feat in subclass["features"]:
            feat["description"] = "\n\n".join(join_paragraphs(feat.pop("body")))
    return result


if __name__ == "__main__":
    data = parse(sys.argv[1])
    with open(sys.argv[2], "w", encoding="utf-8") as out:
        json.dump(data, out, ensure_ascii=False, indent=1)
    for s in data:
        print(s["classId"], s["name"], [f["name"] for f in s["features"]])
