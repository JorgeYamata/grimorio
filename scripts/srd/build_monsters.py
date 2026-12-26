"""Arma src/content/srd/data/monstruos-srd.json (bestiario del SRD).

Uso: python3 scripts/srd/build_monsters.py fuentes/SRD_CC_v5.1_ES.pdf /tmp/srd-db

2014: texto oficial en español del SRD 5.1 (PDF de Wizards, CC-BY-4.0), leído con
parse_monstruos_srd51_es.py. Los id en inglés (srd51:<index>) salen de 5e-bits/5e-database (MIT),
emparejando por características y puntos de golpe.
2024: se agregará por lotes con nuestra traducción del SRD 5.2.1 (scripts/srd/monstruos-2024/*.json).
"""

import glob
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(__file__))
import parse_monstruos_srd51_es as parser  # noqa: E402

OUT = os.path.join(os.path.dirname(__file__), "..", "..", "src", "content", "srd", "data", "monstruos-srd.json")

SIZES = {
    "diminut": "Diminuto",
    "pequeñ": "Pequeño",
    "median": "Mediano",
    "grande": "Grande",
    "enorme": "Enorme",
    "gargantuesc": "Gargantuesco",
}
SIZE_RE = r"(Diminut[oa]s?|Pequeñ[oa]s?|Median[oa]s?|Grandes?|Enormes?|Gargantuesc[oa]s?)"

# Nombres de tipo uniformes para filtrar (el PDF dice "Autómata" y "Muerto viviente").
TYPES = {
    "Autómata": "Constructo",
    "Muerto viviente": "No muerto",
}

# Formas de un mismo monstruo que 5e-bits separa: se usa el id del monstruo base.
BASE_IDS = {
    "giant-rat-diseased": "giant-rat",
    "swarm-of-beetles": "swarm-of-insects",
    "swarm-of-centipedes": "swarm-of-insects",
    "swarm-of-spiders": "swarm-of-insects",
    "swarm-of-wasps": "swarm-of-insects",
}
FORM_SUFFIX = re.compile(r"-(human|hybrid|bear|boar|rat|tiger|wolf|bat|mist|vampire)$")
MANUAL_IDS = {"Sectario fanático": "cult-fanatic"}

FIELD_LABELS = sorted(parser.FIELDS.keys(), key=len, reverse=True)


def split_embedded_fields(monster):
    """Algunas líneas del PDF traen dos campos juntos ("… Inmunidad a estados: asustado")."""
    for _ in range(3):
        changed = False
        for key in list(parser.FIELDS.values()):
            value = monster.get(key)
            if not value:
                continue
            for label in FIELD_LABELS:
                marker = f" {label}:"
                if marker in value:
                    before, after = value.split(marker, 1)
                    monster[key] = before.strip()
                    monster[parser.FIELDS[label]] = after.strip()
                    changed = True
                    break
        if not changed:
            break


# Arreglos de lo que el PDF parte a la mitad (sin cambiar el texto oficial):
#  - palabras cortadas con guion al final del renglón: "mágica- mente" → "mágicamente";
#  - nombres de acción partidos en dos: "Nube de tinta (se recarga tras un descanso corto" + "o largo)".
HYPHEN_RE = re.compile(r"([a-záéíóúüñ])- ([a-záéíóúüñ])")


def dehyphenate(value):
    if isinstance(value, str):
        return HYPHEN_RE.sub(r"\1\2", value)
    if isinstance(value, list):
        return [dehyphenate(item) for item in value]
    if isinstance(value, dict):
        return {key: dehyphenate(item) for key, item in value.items()}
    return value


def join_split_entries(entries):
    joined = []
    for entry in entries:
        previous = joined[-1] if joined else None
        if (
            previous
            and previous["name"].count("(") > previous["name"].count(")")
            and not previous["text"]
            and entry["name"][:1].islower()
        ):
            previous["name"] = f"{previous['name']} {entry['name']}"
            previous["text"] = entry["text"]
        else:
            joined.append(dict(entry))
    return joined


def clean_2014(monster):
    monster = dehyphenate(monster)
    for section in ("traits", "actions", "reactions", "legendary"):
        if monster.get(section):
            monster[section] = join_split_entries(monster[section])
    return monster


# "(armadura natural)" → "armadura natural"; "(armadura natural), 11 si está derribado" →
# "armadura natural; 11 si está derribado".
def ac_note(text):
    note = text.strip()
    note = re.sub(r"^\(([^()]*)\)$", r"\1", note)
    note = re.sub(r"^\(([^()]*)\),?\s+", r"\1; ", note)
    return note or None


def cr_value(cr):
    if "/" in cr:
        num, den = cr.split("/")
        return int(num) / int(den)
    return float(cr)


def english_ids(srd_db):
    path = os.path.join(srd_db, "src", "2014", "en", "5e-SRD-Monsters.json")
    data = json.load(open(path, encoding="utf-8"))
    ids = {}
    for m in data:
        key = (
            (m["strength"], m["dexterity"], m["constitution"], m["intelligence"], m["wisdom"], m["charisma"]),
            m["hit_points"],
        )
        index = BASE_IDS.get(m["index"], m["index"])
        if FORM_SUFFIX.search(index) and index.startswith(("were", "vampire")):
            index = FORM_SUFFIX.sub("", index)
        ids.setdefault(key, index)
    return ids


def build_2014(pdf, srd_db):
    ids = english_ids(srd_db)
    monsters = []
    seen = set()
    for raw in parser.parse(pdf):
        split_embedded_fields(raw)
        meta = re.match(r"^(.*?)\s+" + SIZE_RE + r"\s*(\([^)]*\))?\s*(.*?),\s*(.*)$", raw["meta"])
        if not meta:
            raise SystemExit(f"Tipo sin leer: {raw['name']}: {raw['meta']}")
        type_text, size_word, tags, extra, alignment = meta.groups()
        swarm = type_text == "Enjambre"
        if swarm:  # "Enjambre Mediano de bestias Diminutas"
            type_name = "Bestia"
        else:
            type_name = TYPES.get(type_text, type_text)
        size = next(value for prefix, value in SIZES.items() if size_word.lower().startswith(prefix))

        hp = re.match(r"(\d+)\s*(?:\((.*)\))?", raw["hp"])
        ac = re.match(r"(\d+)\s*(.*)", raw["ac"])
        challenge = re.match(r"([\d/]+)\s*\(([\d.,\s]+)\s*PX\)", raw["challenge"])
        if not (hp and ac and challenge):
            raise SystemExit(f"Datos sin leer: {raw['name']}")
        key = (tuple(raw["abilities"]), int(hp.group(1)))
        english = MANUAL_IDS.get(raw["name"]) or ids.get(key)
        if not english:
            raise SystemExit(f"Sin id en inglés: {raw['name']}")
        monster_id = f"srd51:{english}"
        if monster_id in seen:
            raise SystemExit(f"Id repetido: {monster_id}")
        seen.add(monster_id)

        monster = {
            "id": monster_id,
            "edition": "2014",
            "name": raw["name"],
            "size": size,
            "type": type_name,
            "swarm": swarm,
            "tags": (tags or "").strip("() ") or None,
            "alignment": alignment.strip(),
            "ac": int(ac.group(1)),
            "acNote": ac_note(ac.group(2)),
            "hp": int(hp.group(1)),
            "hpFormula": (hp.group(2) or "").replace(" ", "") or None,
            "speed": raw["speed"],
            "abilities": raw["abilities"],
            "cr": challenge.group(1),
            "crValue": cr_value(challenge.group(1)),
            "xp": int(re.sub(r"[.,\s]", "", challenge.group(2))),
        }
        for key_name in (
            "saves",
            "skills",
            "vulnerabilities",
            "resistances",
            "immunities",
            "conditionImmunities",
            "senses",
            "languages",
        ):
            if raw.get(key_name):
                monster[key_name] = raw[key_name]
        for section in ("traits", "actions", "reactions", "legendary"):
            if raw[section]:
                monster[section] = raw[section]
        if raw["legendaryIntro"]:
            monster["legendaryIntro"] = raw["legendaryIntro"]
        monsters.append(clean_2014(monster))
    return monsters


def load_2024():
    folder = os.path.join(os.path.dirname(__file__), "monstruos-2024")
    monsters = []
    for path in sorted(glob.glob(os.path.join(folder, "*.json"))):
        monsters.extend(json.load(open(path, encoding="utf-8")))
    return monsters


if __name__ == "__main__":
    pdf, srd_db = sys.argv[1], sys.argv[2]
    data = build_2014(pdf, srd_db) + load_2024()
    data.sort(key=lambda m: (m["edition"], m["name"]))
    with open(OUT, "w", encoding="utf-8") as out:
        json.dump(data, out, ensure_ascii=False, separators=(",", ":"))
    counts = {}
    for m in data:
        counts[m["edition"]] = counts.get(m["edition"], 0) + 1
    print(counts, f"{os.path.getsize(OUT) // 1024} KB")
