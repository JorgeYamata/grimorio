"""Bestiario 2024: arma los monstruos del SRD 5.2.1 en español y los junta con los de 2014.

Uso: python3 scripts/srd/build_monsters_2024.py /tmp/srd-db [--pendientes N]

Fuente: 5e-bits/5e-database (MIT), src/2024/en/5e-SRD-Monsters.json, que trae el SRD 5.2.1 (CC-BY-4.0) en inglés.
La traducción es nuestra:
  - Lo que sigue un formato fijo (tamaño, tipo, CA, PG, velocidad, sentidos, tiradas de ataque, "Impacto:",
    salvaciones, "Fallo:", "Éxito:") se traduce aquí mismo con plantillas.
  - El resto (nombres y frases narrativas) va en scripts/srd/monstruos-2024-traducciones/*.json:
    {"nombres": {"index": "Nombre"}, "textos": {"frase en inglés": "frase en español"}}.
Un monstruo entra al bestiario solo cuando TODO su texto está traducido, así se agrega por lotes.
Las distancias se pasan a metros, igual que en 2014 (la app las muestra en pies si el usuario lo prefiere).

Con --pendientes N escribe /tmp/pendientes-2024.json con lo que falta de los siguientes N monstruos.
"""

import glob
import json
import os
import re
import sys

HERE = os.path.dirname(__file__)
OUT = os.path.join(HERE, "..", "..", "src", "content", "srd", "data", "monstruos-srd.json")
DICTS = os.path.join(HERE, "monstruos-2024-traducciones")

SIZES = {
    "Tiny": "Diminuto",
    "Small": "Pequeño",
    "Medium": "Mediano",
    "Large": "Grande",
    "Huge": "Enorme",
    "Gargantuan": "Gargantuesco",
    "Medium or small": "Mediano",
}
TYPES = {
    "aberration": "Aberración",
    "beast": "Bestia",
    "celestial": "Celestial",
    "construct": "Constructo",
    "dragon": "Dragón",
    "elemental": "Elemental",
    "fey": "Feérico",
    "fiend": "Infernal",
    "giant": "Gigante",
    "humanoid": "Humanoide",
    "monstrosity": "Monstruosidad",
    "ooze": "Cieno",
    "plant": "Planta",
    "undead": "No muerto",
}
ALIGNMENTS = {
    "unaligned": "sin alineamiento",
    "chaotic neutral": "caótico neutral",
    "neutral evil": "neutral malvado",
    "lawful evil": "legal malvado",
    "chaotic evil": "caótico malvado",
    "chaotic good": "caótico bueno",
    "neutral good": "neutral bueno",
    "neutral": "neutral",
    "lawful neutral": "legal neutral",
    "lawful good": "legal bueno",
}
DAMAGE = {
    "acid": "ácido",
    "bludgeoning": "contundente",
    "cold": "frío",
    "fire": "fuego",
    "force": "fuerza",
    "lightning": "relámpago",
    "necrotic": "necrótico",
    "piercing": "perforante",
    "poison": "veneno",
    "psychic": "psíquico",
    "radiant": "radiante",
    "slashing": "cortante",
    "thunder": "trueno",
}
CONDITIONS = {
    "Blinded": "cegado",
    "Charmed": "hechizado",
    "Deafened": "ensordecido",
    "Exhaustion": "agotamiento",
    "Frightened": "asustado",
    "Grappled": "agarrado",
    "Incapacitated": "incapacitado",
    "Invisible": "invisible",
    "Paralyzed": "paralizado",
    "Petrified": "petrificado",
    "Poisoned": "envenenado",
    "Prone": "derribado",
    "Restrained": "apresado",
    "Stunned": "aturdido",
    "Unconscious": "inconsciente",
}
ABILITIES = {
    "Strength": "Fuerza",
    "Dexterity": "Destreza",
    "Constitution": "Constitución",
    "Intelligence": "Inteligencia",
    "Wisdom": "Sabiduría",
    "Charisma": "Carisma",
}
ABILITY_SHORT = {"STR": "Fue", "DEX": "Des", "CON": "Con", "INT": "Int", "WIS": "Sab", "CHA": "Car"}
SKILLS = {
    "Acrobatics": "Acrobacias",
    "Animal Handling": "Trato con animales",
    "Arcana": "Conocimiento arcano",
    "Athletics": "Atletismo",
    "Deception": "Engaño",
    "History": "Historia",
    "Insight": "Perspicacia",
    "Intimidation": "Intimidación",
    "Investigation": "Investigación",
    "Medicine": "Medicina",
    "Nature": "Naturaleza",
    "Perception": "Percepción",
    "Performance": "Interpretación",
    "Persuasion": "Persuasión",
    "Religion": "Religión",
    "Sleight of Hand": "Juego de manos",
    "Stealth": "Sigilo",
    "Survival": "Supervivencia",
}
SENSES = {
    "blindsight": "visión ciega",
    "darkvision": "visión en la oscuridad",
    "tremorsense": "sentido de la vibración",
    "truesight": "visión verdadera",
}
SPEEDS = {"fly": "volar", "swim": "nadar", "climb": "trepar", "burrow": "excavar"}
LANGUAGES = {
    "Common": "común",
    "Draconic": "dracónico",
    "Infernal": "infernal",
    "Abyssal": "abisal",
    "Giant": "gigante",
    "Goblin": "goblin",
    "Primordial": "primordial",
    "Ignan": "ígneo",
    "Terran": "terrano",
    "Auran": "aurano",
    "Aquan": "acuano",
    "Celestial": "celestial",
    "Elvish": "élfico",
    "Sylvan": "silvano",
    "Deep Speech": "habla profunda",
    "Undercommon": "infracomún",
    "Thieves’ Cant": "jerga de ladrones",
    "Druidic": "druídico",
    "Gnoll": "gnoll",
    "Sahuagin": "sahuagin",
    "Otyugh": "otyugh",
    "Blink Dog": "perro intermitente",
    "Dwarvish": "enano",
    "Gnomish": "gnómico",
    "Halfling": "mediano",
    "Orc": "orco",
    "Sphinx": "esfinge",
    "Worg": "huargo",
    "Winter Wolf": "lobo invernal",
    "Giant Eagle": "águila gigante",
    "Giant Elk": "alce gigante",
    "Giant Owl": "búho gigante",
    "All": "todos",
}
AREAS = {
    "Cone": "cono",
    "Cube": "cubo",
    "Emanation": "emanación",
    "Sphere": "esfera",
    "Cylinder": "cilindro",
}
ARMOR = {
    "Leather Armor": "armadura de cuero",
    "Studded Leather Armor": "armadura de cuero tachonado",
    "Chain Shirt": "camisa de malla",
    "Hide Armor": "armadura de pieles",
    "Breastplate": "coraza",
    "Shield": "escudo",
    "Half-Plate Armor": "semiplacas",
    "Plate Armor": "armadura de placas",
    "Chain Mail": "cota de malla",
    "Splint Armor": "armadura de bandas",
}
# Nombres de acciones y rasgos que se repiten en muchos monstruos.
COMMON_NAMES = {
    "Multiattack": "Ataque múltiple",
    "Bite": "Mordisco",
    "Claw": "Garra",
    "Claws": "Garras",
    "Tail": "Cola",
    "Rend": "Desgarrar",
    "Gore": "Cornada",
    "Hooves": "Pezuñas",
    "Slam": "Golpe",
    "Tentacle": "Tentáculo",
    "Tentacles": "Tentáculos",
    "Sting": "Aguijón",
    "Talons": "Garras",
    "Beak": "Pico",
    "Ram": "Embestida",
    "Fist": "Puño",
    "Scimitar": "Cimitarra",
    "Shortsword": "Espada corta",
    "Longsword": "Espada larga",
    "Greatsword": "Mandoble",
    "Greataxe": "Gran hacha",
    "Shortbow": "Arco corto",
    "Longbow": "Arco largo",
    "Light Crossbow": "Ballesta ligera",
    "Heavy Crossbow": "Ballesta pesada",
    "Dagger": "Daga",
    "Spear": "Lanza",
    "Javelin": "Jabalina",
    "Mace": "Maza",
    "Club": "Clava",
    "Greatclub": "Gran clava",
    "Morningstar": "Lucero del alba",
    "Warhammer": "Martillo de guerra",
    "Pike": "Pica",
    "Sling": "Honda",
    "Rock": "Roca",
    "Spellcasting": "Lanzamiento de conjuros",
    "Legendary Resistance": "Resistencia legendaria",
    "Amphibious": "Anfibio",
    "Pack Tactics": "Tácticas de manada",
    "Keen Smell": "Olfato agudo",
    "Keen Senses": "Sentidos agudos",
    "Keen Hearing and Smell": "Oído y olfato agudos",
    "Keen Sight": "Vista aguda",
    "Water Breathing": "Respirar bajo el agua",
    "Spider Climb": "Trepar cual arácnido",
    "Sunlight Sensitivity": "Sensibilidad a la luz del sol",
    "Magic Resistance": "Resistencia mágica",
    "Flyby": "Vuelo rasante",
    "Hold Breath": "Contener la respiración",
    "Pounce": "Abalanzarse",
    "Charge": "Embestida",
    "Trampling Charge": "Embestida arrolladora",
    "Swarm": "Enjambre",
    "Undead Resilience": "Resistencia de no muerto",
    "Parry": "Parada",
    "Nimble Escape": "Escape ágil",
    "Fire Breath": "Aliento de fuego",
    "Cold Breath": "Aliento de frío",
    "Lightning Breath": "Aliento de relámpago",
    "Acid Breath": "Aliento de ácido",
    "Poison Breath": "Aliento venenoso",
    "Shape-Shift": "Cambiar de forma",
    "Pounce (Legendary Action)": "Abalanzarse",
    "Frightful Presence": "Presencia aterradora",
    "Spiderweb": "Telaraña",
    "Web": "Telaraña",
    "Web Walker": "Caminante de telarañas",
    "Web Sense": "Sentir telarañas",
    "Echolocation": "Ecolocalización",
    "Siege Monster": "Monstruo de asedio",
    "Illumination": "Iluminación",
    "Bloodied Fury": "Furia ensangrentada",
}

ft_re = re.compile(r"(\d+)(?:-foot| feet| ft\.?)")


def meters(feet):
    value = int(feet) * 0.3  # 5 pies = 1,5 m (la misma regla del SRD en español)
    text = f"{value:.1f}".rstrip("0").rstrip(".")
    return text.replace(".", ",") + " m"


def feet_to_m(text):
    return ft_re.sub(lambda m: meters(m.group(1)), text)


def cr_text(cr):
    return {0.125: "1/8", 0.25: "1/4", 0.5: "1/2"}.get(cr, str(int(cr)))


def damage_clause(text):
    """'22 (3d10 + 6) Bludgeoning damage' → '22 (3d10 + 6) de daño contundente'."""
    match = re.fullmatch(r"(\d+)(?: \((\d+d\d+(?: [+−–-] \d+)?)\))? (\w+) damage", text.strip())
    if not match or match.group(3).lower() not in DAMAGE:
        return None
    number, dice, kind = match.groups()
    dice = dice.replace("–", "-") if dice else dice  # la app entiende "-" y "−", no el guion largo
    roll = f"{number} ({dice})" if dice else number
    physical = kind.lower() in ("bludgeoning", "piercing", "slashing")
    return f"{roll} de daño {'' if physical else 'de '}{DAMAGE[kind.lower()]}"


def damage_list(text):
    parts = re.split(r" plus ", text)
    clauses = [damage_clause(part) for part in parts]
    if any(clause is None for clause in clauses):
        return None
    return " más ".join(clauses)


def template(sentence, texts=None):
    """Frases con formato fijo. Devuelve el texto en español o None."""
    s = sentence.strip()
    m = re.fullmatch(r"(Melee|Ranged|Melee or Ranged) Attack Roll: ([+−-]\d+)(?: to hit)?, (.+?)\.", s)
    if m:
        kind = {"Melee": "cuerpo a cuerpo", "Ranged": "a distancia", "Melee or Ranged": "cuerpo a cuerpo o a distancia"}[
            m.group(1)
        ]
        reach = m.group(3)
        reach = re.sub(r"reach (\d+) (?:ft\.?|feet)", lambda x: f"alcance {meters(x.group(1))}", reach)
        reach = re.sub(
            r"range (\d+)/(\d+) ft\.?", lambda x: f"distancia {meters(x.group(1))[:-2]}/{meters(x.group(2))}", reach
        )
        reach = re.sub(r"range (\d+) (?:ft\.?|feet)", lambda x: f"distancia {meters(x.group(1))}", reach)
        reach = reach.replace(" or ", " o ")
        if re.search(r"[A-Za-z]{3,}", re.sub(r"alcance|distancia", "", reach)) and " o " not in reach:
            return None
        return f"Tirada de ataque {kind}: {m.group(2)} a impactar, {reach}."
    m = re.fullmatch(r"Hit: (.+?)\.", s)
    if m:
        dmg = damage_list(m.group(1))
        if dmg:
            return f"Impacto: {dmg}."
        r = re.fullmatch(r"(.+? damage), and (.+)", m.group(1))
        if r and damage_list(r.group(1)) and texts is not None and r.group(2) + "." in texts:
            rest = texts[r.group(2) + "."].rstrip(".")
            return f"Impacto: {damage_list(r.group(1))}, y {rest[0].lower() + rest[1:]}."
        return None
    m = re.fullmatch(r"Failure: (.+?)\.", s)
    if m:
        dmg = damage_list(m.group(1))
        if dmg:
            return f"Fallo: {dmg}."
        r = re.fullmatch(r"(.+? damage), and (.+)", m.group(1))
        if r and damage_list(r.group(1)) and texts is not None and r.group(2) + "." in texts:
            rest = texts[r.group(2) + "."].rstrip(".")
            return f"Fallo: {damage_list(r.group(1))}, y {rest[0].lower() + rest[1:]}."
        return None
    if s in ("Success: Half damage.", "Success: Half damage only."):
        return "Éxito: la mitad del daño."
    m = re.fullmatch(r"(\w+) Saving Throw: DC (\d+)(?:, (.+))?\.", s)
    if m and m.group(1) in ABILITIES:
        head = f"Tirada de salvación de {ABILITIES[m.group(1)]} CD {m.group(2)}"
        tail = m.group(3)
        if not tail:
            return head + "."
        t = re.fullmatch(r"each creature in an? (\d+)-foot (Cone|Cube|Emanation|Sphere)(?: originating from (?:it|itself|\{X\}))?", tail)
        if t:
            return f"{head}: cada criatura en un{'a' if t.group(2) in ('Emanation', 'Sphere') else ''} {AREAS[t.group(2)]} de {meters(t.group(1))}."
        t = re.fullmatch(r"each creature in an? (\d+)-foot-long, (\d+)-foot-wide Line", tail)
        if t:
            return f"{head}: cada criatura en una línea de {meters(t.group(1))} de largo y {meters(t.group(2))} de ancho."
        t = re.fullmatch(r"one creature \{X\} can see within (\d+) feet", tail)
        if t:
            return f"{head}: una criatura que {{X}} pueda ver a {meters(t.group(1))} o menos."
        t = re.fullmatch(r"each creature in an? (\d+)-foot-radius Sphere centered on a point \{X\} can see within (\d+) feet", tail)
        if t:
            return (
                f"{head}: cada criatura en una esfera de {meters(t.group(1))} de radio centrada en un punto que {{X}} "
                f"pueda ver a {meters(t.group(2))} o menos."
            )
        if texts is not None and tail + "." in texts:
            rest = texts[tail + "."].rstrip(".")
            return f"{head}: {rest[0].lower() + rest[1:]}."
        return None
    m = re.fullmatch(r"\{X\} makes (one|two|three|four|five) (.+?) attacks?\.", s)
    if m:
        number = {"one": "un", "two": "dos", "three": "tres", "four": "cuatro", "five": "cinco"}[m.group(1)]
        attack = COMMON_NAMES.get(m.group(2)) or (texts or {}).get(m.group(2))
        if attack:
            return f"{{X}} realiza {number} ataque{'s' if number != 'un' else ''} de {attack}."
        return None
    return None


def split_sentences(text):
    return [part for part in re.split(r"(?<=[.!?])\s+(?=[A-Z{])", text.strip()) if part]


def short_name(english_name):
    """Palabras con que la criatura se nombra en su texto ("the dragon", "the wyrmling", "the rug")."""
    base = english_name.split(",")[0].strip().lower()
    words = [word for word in re.findall(r"[a-z’'-]+", base) if len(word) > 2 and word not in ("the", "and")]
    return [base] + [word for word in words if word != base]  # primero el nombre completo ("the death dog")


def normalize(sentence, words):
    """'The dragon makes…' → '{X} makes…': así una frase sirve para todos los dragones."""
    s = sentence
    for word in words:
        s = re.sub(rf"\b[Tt]he {re.escape(word)}(?=\W)", "{X}", s)
    s = s.replace("5-footwide", "5-foot-wide").replace("10-footwide", "10-foot-wide").replace("re appears", "reappears")
    return re.sub(r"(\d+)foot", r"\1-foot", s)


class Translator:
    def __init__(self):
        self.names = {}
        self.texts = {}
        self.refs = {}  # cómo se nombra en el texto: "el dragón", "la arpía"
        for path in sorted(glob.glob(os.path.join(DICTS, "*.json"))):
            data = json.load(open(path, encoding="utf-8"))
            for index, value in data.get("nombres", {}).items():
                name, ref = value if isinstance(value, list) else (value, None)
                self.names[index] = name
                if ref:
                    self.refs[index] = ref
            self.refs.update(data.get("referencias", {}))
            self.texts.update(data.get("textos", {}))
        self.missing = []
        self.short = ""
        self.ref = None

    def render(self, spanish):
        if "{X}" not in spanish:
            return spanish
        if not self.ref:
            self.missing.append(f"REFERENCIA:{self.index}")
            return None
        out = spanish.replace("{X}", self.ref)
        out = re.sub(r"(^|[.!?:]\s+)(el|la|los|las)\b", lambda m: m.group(1) + m.group(2).capitalize(), out)
        return re.sub(r"\b([Dd]e|[Aa]) el\b", lambda m: "del" if m.group(1).lower() == "de" else "al", out)

    def text(self, english):
        """Traduce un texto (rasgo o acción) frase por frase; anota lo que falta."""
        english = normalize(english, self.short)
        if english in self.texts:
            return self.render(self.texts[english])
        out = []
        for sentence in split_sentences(english):
            done = template(sentence, self.texts) or self.texts.get(sentence)
            if done is None:
                self.missing.append(sentence)
                out.append(None)
            else:
                out.append(self.render(done))
        return None if None in out else " ".join(out)

    def name(self, english):
        base = re.sub(r"\s*\(.*\)$", "", english)
        found = self.texts.get(english) or COMMON_NAMES.get(english)
        if found:
            return found
        if base != english and (self.texts.get(base) or COMMON_NAMES.get(base)):
            return self.texts.get(base) or COMMON_NAMES.get(base)
        self.missing.append(english)
        return None


SPELLS_FILE = os.path.join(HERE, "..", "..", "src", "content", "srd", "data", "hechizos-srd.json")
SPELLS = {sp["key"]: sp for sp in json.load(open(SPELLS_FILE, encoding="utf-8")) if sp["edition"] == "2024"}


def spell_list(spellcasting, tr):
    """Lista de conjuros agrupada: "A voluntad: … 1/día cada uno: …"."""
    groups = {}
    for spell in spellcasting["spells"]:
        info = SPELLS.get(spell["index"])
        if not info:
            tr.missing.append(f"CONJURO:{spell['index']}")
            continue
        name = info["name"]
        if spell.get("level", info["level"]) > info["level"]:
            name += f" (versión de nivel {spell['level']})"
        usage = spell.get("usage") or {"type": "at will"}
        label = "A voluntad" if usage["type"] == "at will" else f"{usage['times']}/día cada uno"
        groups.setdefault(label, []).append(name)
    order = sorted(groups, key=lambda label: (label != "A voluntad", label))
    return " ".join(f"{label}: {', '.join(groups[label])}." for label in order)


def usage_suffix(usage):
    if not usage:
        return ""
    if usage["type"] == "recharge on roll":
        low = usage.get("min_value", 6)
        return f" (recarga {low}–6)" if low < 6 else " (recarga 6)"
    if usage["type"] == "per day":
        lair = usage.get("times_in_lair")
        return f" ({usage['times']}/día, o {lair}/día en su guarida)" if lair else f" ({usage['times']}/día)"
    if usage["type"] == "recharge after rest":
        return " (se recupera tras un descanso corto o largo)"
    return ""


def languages(text, tr):
    if not text or text == "None":
        return None
    if text in tr.texts:
        return tr.texts[text]
    out = text
    out = re.sub(r"telepathy (\d+) ft\.", lambda m: f"telepatía {meters(m.group(1))}", out)
    out = out.replace("Understands commands given in any language", "entiende las órdenes que recibe en cualquier idioma")
    out = out.replace("Understands ", "entiende ").replace("understands ", "entiende ")
    out = out.replace(" but can’t speak them", " pero no puede hablarlos").replace(" but can’t speak", " pero no puede hablar")
    words = {"plus one other language": "y otro idioma", "plus two other languages": "y otros dos idiomas",
             "plus three other languages": "y otros tres idiomas", "plus five other languages": "y otros cinco idiomas"}
    for en, es in words.items():
        out = out.replace(en, es)
    for en, es in sorted(LANGUAGES.items(), key=lambda kv: -len(kv[0])):
        out = re.sub(rf"\b{re.escape(en)}\b", es, out)
    out = out.replace(" and ", " y ")
    if re.search(r"[A-Za-z]*\b(can|form|works|only|with|that|the|doesn|allow|commands|given|language|any)\b", out):
        tr.missing.append(text)
        return None
    return out


def build_monster(m, tr, spanish_2014):
    missing_before = len(tr.missing)
    tr.index = m["index"]
    tr.short = short_name(m["name"])
    tr.ref = tr.refs.get(m["index"])
    name = tr.names.get(m["index"]) or spanish_2014.get(m["index"])
    if not name:
        tr.missing.append(f"NOMBRE:{m['index']}:{m['name']}")
    type_text = m["type"]
    swarm = type_text.startswith("swarm of")
    type_name = "Bestia" if "beasts" in type_text else "No muerto" if "undead" in type_text else TYPES.get(type_text)
    ac = m["armor_class"][0]
    armor = ", ".join(ARMOR[a["name"]] for a in ac.get("armor", [])) or None
    speed = [meters(re.match(r"\d+", m["speed"]["walk"]).group())]
    for key, label in SPEEDS.items():
        if key in m["speed"]:
            speed.append(f"{label} {meters(re.match(r'\d+', m['speed'][key]).group())}")
    if m["speed"].get("hover"):
        speed[-1] += " (levitar)"
    saves = [
        f"{ABILITY_SHORT[p['proficiency']['name'].split(': ')[1]]} {p['value']:+d}"
        for p in m.get("proficiencies", [])
        if p["proficiency"]["name"].startswith("Saving Throw")
    ]
    skills = [
        f"{SKILLS[p['proficiency']['name'].split(': ')[1]]} {p['value']:+d}"
        for p in m.get("proficiencies", [])
        if p["proficiency"]["name"].startswith("Skill")
    ]
    senses = [f"{SENSES[k]} {meters(re.match(r'\d+', v).group())}" for k, v in m["senses"].items() if k in SENSES]
    senses.append(f"Percepción pasiva {m['senses']['passive_perception']}")

    def dmg_list(key):
        items = []
        for x in m[key]:
            items.append(DAMAGE.get(x) or tr.texts.get(x) or (tr.missing.append(x) or x))
        return ", ".join(items) or None

    cond = ", ".join(CONDITIONS[c["name"] if isinstance(c, dict) else c] for c in m["condition_immunities"]) or None
    immunities = dmg_list("damage_immunities")
    if cond:
        immunities = f"{immunities}; {cond}" if immunities else cond

    def entries(key):
        result = []
        for a in m.get(key) or []:
            entry_name = tr.name(a["name"])
            text = tr.text(a["desc"])
            if text and a.get("spellcasting") and a["desc"].rstrip().endswith(":"):
                text = f"{text} {spell_list(a['spellcasting'], tr)}"
            if entry_name and text:
                result.append({"name": entry_name + usage_suffix(a.get("usage")), "text": feet_to_m(text)})
        return result or None

    monster = {
        "id": f"srd521:{m['index']}",
        "edition": "2024",
        "name": name,
        "size": SIZES[m["size"]],
        "type": type_name,
        "swarm": swarm,
        "tags": None,
        "alignment": ALIGNMENTS[m["alignment"]],
        "ac": ac["value"],
        "acNote": armor,
        "hp": m["hit_points"],
        "hpFormula": (m.get("hit_points_roll") or m.get("hit_dice") or "").replace(" ", "") or None,
        "speed": ", ".join(speed),
        "abilities": [m[k] for k in ("strength", "dexterity", "constitution", "intelligence", "wisdom", "charisma")],
        "cr": cr_text(m["challenge_rating"]),
        "crValue": float(m["challenge_rating"]),
        "xp": m["xp"],
    }
    if m["size"] == "Medium or small":
        monster["tags"] = "o Pequeño"
    optional = {
        "saves": ", ".join(saves) or None,
        "skills": ", ".join(skills) or None,
        "vulnerabilities": dmg_list("damage_vulnerabilities"),
        "resistances": dmg_list("damage_resistances"),
        "immunities": immunities,
        "senses": ", ".join(senses),
        "languages": languages(m["languages"], tr),
        "traits": entries("special_abilities"),
        "actions": entries("actions"),
        "bonusActions": entries("bonus_actions"),
        "reactions": entries("reactions"),
        "legendary": entries("legendary_actions"),
    }
    for key, value in optional.items():
        if value:
            monster[key] = value
    if monster.get("legendary"):
        uses = "3 (4 en su guarida)" if m.get("xp_in_lair") else "3"
        monster["legendaryIntro"] = (
            f"Usos de acción legendaria: {uses}. Justo después del turno de otra criatura, puede gastar un uso para "
            "realizar una de las siguientes acciones. Recupera todos los usos gastados al inicio de cada uno de sus turnos."
        )
    return monster if len(tr.missing) == missing_before else None


# Errores de la fuente (5e-bits): la mula trae los rasgos de un pulpo. Se corrige con la ficha del SRD 5.2.1.
FIXES = {
    "mule": {
        "special_abilities": [
            {
                "name": "Beast of Burden",
                "desc": "The mule counts as one size larger for the purpose of determining its carrying capacity.",
            }
        ],
        "actions": [
            {"name": "Hooves", "desc": "Melee Attack Roll: +4, reach 5 ft. Hit: 4 (1d4 + 2) Bludgeoning damage."}
        ],
        "reactions": None,
    }
}


def main():
    srd_db = sys.argv[1]
    pending_count = int(sys.argv[sys.argv.index("--pendientes") + 1]) if "--pendientes" in sys.argv else 0
    source = json.load(open(os.path.join(srd_db, "src", "2024", "en", "5e-SRD-Monsters.json"), encoding="utf-8"))
    for m in source:
        m.update(FIXES.get(m["index"], {}))
    current = json.load(open(OUT, encoding="utf-8"))
    spanish_2014 = {m["id"].split(":", 1)[1]: m["name"] for m in current if m["edition"] == "2014"}
    tr = Translator()
    done, pending = [], {}
    for m in sorted(source, key=lambda x: x["name"]):
        before = len(tr.missing)
        monster = build_monster(m, tr, spanish_2014)
        if monster:
            done.append(monster)
        elif len(pending) < pending_count:
            pending[m["index"]] = sorted(set(tr.missing[before:]))
    data = [m for m in current if m["edition"] == "2014"] + done
    data.sort(key=lambda m: (m["edition"], m["name"]))
    with open(OUT, "w", encoding="utf-8") as out:
        json.dump(data, out, ensure_ascii=False, separators=(",", ":"))
    print(f"2024: {len(done)} de {len(source)} traducidos · {os.path.getsize(OUT) // 1024} KB")
    if pending_count:
        with open("/tmp/pendientes-2024.json", "w", encoding="utf-8") as out:
            json.dump(pending, out, ensure_ascii=False, indent=1)
        print(f"Pendientes de {len(pending)} monstruos en /tmp/pendientes-2024.json")


if __name__ == "__main__":
    main()
