"""Genera src/content/srd/data/hechizos-srd.json con los hechizos del SRD.

- 2014: texto oficial en español del SRD 5.1 (PDF de Wizards en fuentes/, CC-BY-4.0).
- 2024: traducción fiel del SRD 5.2.1 (scripts/srd/hechizos-2024/*.json).
- Nivel, escuela, ritual, componentes y clases salen de 5e-bits/5e-database (MIT).

Uso:
  git clone https://github.com/5e-bits/5e-database.git /tmp/srd-db
  python3 scripts/srd/build_spells.py fuentes/SRD_CC_v5.1_ES.pdf /tmp/srd-db

Solo entran los hechizos que tienen nombre en scripts/srd/nombres.json (se agregan por lotes).
Las tiradas (daño, salvación, curación) van aparte, en src/content/srd/spellEffects.ts.
"""

import glob
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)

from parse_srd51_es import parse  # noqa: E402

CLASSES = {"bard", "cleric", "druid", "paladin", "ranger", "sorcerer", "warlock", "wizard"}
# Párrafo de los trucos 2014 que dice cómo mejoran: va a "higherLevels".
CANTRIP_UPGRADE = re.compile(r"(cuando alcanzas (el )?nivel(es)? 5|alcanzas niveles superiores)")


def load_json(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


# Erratas del PDF oficial en los componentes materiales.
MATERIAL_FIXES = {"una piza de cal": "una pizca de cal"}


def components(data, material):
    comps = data.get("components") or []
    for old, new in MATERIAL_FIXES.items():
        material = material.replace(old, new) if material else material
    return {
        "verbal": "V" in comps,
        "somatic": "S" in comps,
        "material": "M" in comps,
        "materialDescription": material if "M" in comps else "",
    }


def classes_of(data):
    return sorted({c["index"] for c in data.get("classes", [])} & CLASSES)


def build(pdf, db):
    names = load_json(os.path.join(HERE, "nombres.json"))
    es51 = {s["name"]: s for s in parse(pdf)}
    en14 = {s["index"]: s for s in load_json(os.path.join(db, "src/2014/en/5e-SRD-Spells.json"))}
    en24 = {s["index"]: s for s in load_json(os.path.join(db, "src/2024/en/5e-SRD-Spells.json"))}
    fixes14 = load_json(os.path.join(HERE, "correcciones-2014.json"))
    tr24 = {}
    for path in sorted(glob.glob(os.path.join(HERE, "hechizos-2024", "*.json"))):
        tr24.update(load_json(path))

    spells = []
    problems = []
    for key, name in names.items():
        if key in en14:
            src = en14[key]
            es = es51.get(name)
            if es is None:
                problems.append(f"2014 {key}: no encontré «{name}» en el PDF")
            else:
                description = es["description"]
                higher = es["higherLevels"]
                if src["level"] == 0 and not higher:
                    parts = description.split("\n\n")
                    if len(parts) > 1 and CANTRIP_UPGRADE.search(parts[-1]):
                        higher = parts[-1]
                        description = "\n\n".join(parts[:-1])
                for old, new in fixes14.get(key, []):
                    if old not in description:
                        problems.append(f"2014 {key}: no encontré el texto a corregir «{old.strip()[:30]}»")
                    description = description.replace(old, new)
                # Si la escuela no coincide, manda el PDF oficial (p. ej. Revivir es Nigromancia).
                if es["level"] != src["level"]:
                    problems.append(f"2014 {key}: el nivel no coincide con «{name}»")
                spells.append(
                    {
                        "key": key,
                        "edition": "2014",
                        "name": name,
                        "level": src["level"],
                        "school": es["school"],
                        "castingTime": es["castingTime"],
                        "range": es["range"],
                        "components": es["components"],
                        "duration": es["duration"],
                        "concentration": src["concentration"],
                        "ritual": src["ritual"],
                        "classes": classes_of(src),
                        "description": description,
                        "higherLevels": higher,
                    }
                )
        if key in en24:
            src = en24[key]
            tr = tr24.get(key)
            if tr is None:
                problems.append(f"2024 {key}: falta la traducción")
                continue
            duration = tr["duration"]
            spells.append(
                {
                    "key": key,
                    "edition": "2024",
                    "name": tr.get("name", name),
                    "level": src["level"],
                    "school": src["school"]["index"],
                    "castingTime": tr["castingTime"],
                    "range": tr["range"],
                    "components": components(src, tr.get("material", "")),
                    "duration": duration,
                    "concentration": duration.startswith("Concentración"),
                    "ritual": src["ritual"],
                    "classes": classes_of(src),
                    "description": tr["description"],
                    "higherLevels": tr.get("higherLevels", ""),
                }
            )
            comps = spells[-1]["components"]
            if comps["material"] and not comps["materialDescription"]:
                problems.append(f"2024 {key}: falta el componente material")
        if key not in en14 and key not in en24:
            problems.append(f"{key}: no existe en los datos del SRD")

    # Algunos registros de 5e-database vienen sin componentes; se corrigen aquí.
    fixes24 = {
        "guidance": "VS",
        "resistance": "VS",
        "sorcerous-burst": "VS",
        "divine-smite": "V",
        "searing-smite": "V",
        "find-steed": "VS",
        "contagion": "VS",
        "power-word-heal": "V",
        "power-word-kill": "V",
    }
    for spell in spells:
        if spell["edition"] == "2024" and spell["key"] in fixes24:
            letters = fixes24[spell["key"]]
            spell["components"]["verbal"] = "V" in letters
            spell["components"]["somatic"] = "S" in letters

    spells.sort(key=lambda s: (s["edition"], s["level"], s["name"]))
    return spells, problems


if __name__ == "__main__":
    spells, problems = build(sys.argv[1], sys.argv[2])
    out_path = os.path.join(ROOT, "src", "content", "srd", "data", "hechizos-srd.json")
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    with open(out_path, "w", encoding="utf-8") as out:
        json.dump(spells, out, ensure_ascii=False, indent=1)
        out.write("\n")
    for p in problems:
        print("AVISO:", p)
    print(len(spells), "hechizos →", os.path.relpath(out_path, ROOT))
