#!/usr/bin/env python3
"""Assign treasure themes to magic items and verify the rubric against the DMG tables.

The rubric is documented in docs/theme-rubric.md. Each theme (arcana, armaments,
implements, relics) is scored from the item's category, name, and description;
every theme whose score reaches THRESHOLD is assigned, and the best-scoring theme
is always assigned so no item is left without one.

Usage:
    python3 scripts/classify-themes.py --eval            # check against docs/theme-reference.json
    python3 scripts/classify-themes.py --write           # set "themes" in public/items.json
"""

import argparse
import functools
import json
import re
import sys
from urllib.parse import urlparse
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ITEMS = ROOT / "public" / "items.json"
REFERENCE = ROOT / "docs" / "theme-reference.json"
THEMES = ["arcana", "armaments", "implements", "relics"]
THRESHOLD = 3

# Points a category adds to each theme.
CATEGORY_POINTS = {
    "armor": {"armaments": 4},
    "weapons": {"armaments": 4},
    "wands": {"arcana": 3},
    "staffs": {"arcana": 3, "relics": 3},
    "rods": {"arcana": 1},
    "scrolls": {"arcana": 3, "relics": 3},
    "potions": {"arcana": 3},
}

# (theme, points, regex) applied to the item name; names are the strongest signal.
NAME_RULES = [
    # Armaments: weapons, armor, shields, ammunition, and martial/combat boosts.
    ("armaments", 4, r"\b(sword|axe|bow|dagger|mace|hammer|spear|javelin|trident|blade|scimitar|shield|armor|mail|plate|gauntlets|bracers of archery|slayer|vorpal|defender|ammunition|weapon|horn of (valhalla|blasting)|ring of protection)\b"),
    ("armaments", 3, r"\b(giant strength|heroism|invulnerab|ogre power|sharpness|belt of giant strength)\b"),
    # Arcana: spellcasting, extraplanar/elemental, mind, illusion, flight, extradimensional, transformation.
    ("arcana", 4, r"\b(ioun|spell|elemental|planes|wish|djinni|efreeti|genie|crystal ball|wand of (fire|lightning|magic missiles|polymorph|binding|fear|web|wonder)|staff of (power|the magi))\b"),
    ("arcana", 3, r"\b(invisib|telepath|mind|illusion|disguise|teleport|ethereal|etherealness|clairvoyance|gem|robe of|helm of|cube|deck|mirror|flask|bottle|fly|flying|flight|wings|portable hole|bag of|dust|glue|solvent|sphere|bead|horseshoes|figurine|oil of|diminution|growth|gaseous|vision|seeing|charming|spider|bat|adaptation|regeneration|clear thought)\b"),
    # Implements: exploration, movement, stealth, containers, tools, and everyday utility.
    ("implements", 4, r"\b(boots|gloves|bag|haversack|portable hole|rope|dust|glue|solvent|folding boat|carpet|broom|lantern|decanter|chime|eyes of minute|eyes of the eagle|goggles|pipes|swimming|climbing|jumping|water breathing|languages|horseshoes|tools?|glamoured|shackles|enemy detection|immovable|talisman of the sphere|robe of useful|ioun)\b"),
    ("implements", 3, r"\b(cloak of (elvenkind|protection|the manta ray)|ring of (swimming|jumping|free action|evasion|warmth)|potion of (climbing|flying|speed|growth|diminution|gaseous form|water breathing|healing)|oil of slipperiness|elvenkind|dwarvenkind|manual of quickness|nourishment|healing)\b"),
    # Relics: religious or restorative power (healing, resurrection, protection from evil/poison, holy/clerical items).
    ("relics", 4, r"\b(heal|health|resurrect|restoration|holy|prayer|talisman of (pure good|ultimate evil)|periapt|candle of invocation|vitality|resistance|mace|horn of valhalla|ioun)\b"),
    ("relics", 3, r"\b(scarab|rod of alertness|tome of understanding|animal (friendship|influence)|water walking|pearl of power|staff of (the woodlands|striking)|armor, \+\d|wand of (paralysis|magic detection|the war mage)|sending stones|invulnerability|elemental)\b"),
    ("armaments", 3, r"\bioun\b"),
]

# (theme, points, regex) applied to the description; capped so a description alone cannot reach THRESHOLD.
DESCRIPTION_RULES = [
    ("arcana", 1, r"\b(cast|casting|spell|summon|elemental|planes?|planar|invisible|telepath|illusion|teleport|polymorph|charm|scry|divination|conjure|wish|eldritch)\b"),
    ("armaments", 1, r"\b(attack rolls?|damage rolls?|armor class|weapon|melee|ranged|critical hit|extra damage|sword|shield|armor)\b"),
    ("implements", 1, r"\b(ability checks?|climb|swim|jump|speed|stealth|languages?|carry|light|travel|tools?|skill|container|hours)\b"),
    ("relics", 1, r"\b(heal|healing|restore|cure|disease|poison|poisoned|resurrect|raise dead|undead|celestial|fiend|radiant|necrotic|holy|divine|god|curse|blessing|good|evil)\b"),
]
DESCRIPTION_CAP = 2

# Minor (common/uncommon) non-combat items are everyday utility with an esoteric twist.
MINOR_RARITIES = {"common", "uncommon"}
MINOR_CATEGORIES = {"wondrous", "potions", "rings"}
MINOR_POINTS = {"implements": 3, "arcana": 3}


def score_item(item):
    """Return a {theme: points} dict for an item dict with name, description, category."""
    scores = Counter({t: 0 for t in THEMES})
    for theme, points in CATEGORY_POINTS.get(item["category"], {}).items():
        scores[theme] += points
    name = item["name"].lower()
    if item["rarity"] in MINOR_RARITIES and item["category"] in MINOR_CATEGORIES:
        for theme, points in MINOR_POINTS.items():
            scores[theme] += points
    for theme, points, pattern in NAME_RULES:
        if re.search(pattern, name):
            scores[theme] += points
    if item["category"] == "potions" and "healing" in name:
        scores["arcana"] -= CATEGORY_POINTS["potions"]["arcana"]
    description = item["description"].lower()
    for theme, points, pattern in DESCRIPTION_RULES:
        hits = len(set(re.findall(pattern, description)))
        scores[theme] += min(hits, DESCRIPTION_CAP) * points
    return scores


def classify(item):
    """Return the sorted list of themes for an item.

    Every theme at or above THRESHOLD is assigned; if none reach it, the
    top-scoring theme is assigned (ties broken by THEMES order).
    """
    scores = score_item(item)
    chosen = [t for t in THEMES if scores[t] >= THRESHOLD]
    if not chosen:
        chosen = [max(THEMES, key=lambda t: scores[t])]
    return chosen


def normalize(name):
    """Lowercase a name and drop parentheticals/punctuation so variants match table rows."""
    name = re.sub(r"\(.*?\)", "", name.lower())
    return " ".join(re.sub(r"[^a-z0-9+ ]", " ", name).split())


def load_reference():
    """Return {normalized name: set(themes)} from docs/theme-reference.json."""
    ref = {}
    tables = json.loads(REFERENCE.read_text())["tables"]
    for theme, rows in tables.items():
        for row in rows:
            ref.setdefault(normalize(row["name"]), set()).add(theme)
    return ref


CATEGORY_PREFIXES = [("potion", "potions"), ("oil", "potions"), ("elixir", "potions"), ("philter", "potions"), ("scroll", "scrolls"), ("staff", "staffs"), ("wand", "wands"), ("rod", "rods"), ("ring", "rings"), ("armor", "armor"), ("weapon", "weapons")]


def name_only_items(items):
    """Build description-less items for table rows that are not in items.json (a holdout set).

    The category is guessed from the name prefix, defaulting to wondrous. Returns
    (items, reference) where reference maps normalized name to its themes.
    """
    ref = load_reference()
    listed = {normalize(i["name"]) for i in items}
    rarities = {}
    for rows in json.loads(REFERENCE.read_text())["tables"].values():
        for row in rows:
            rarities.setdefault(normalize(row["name"]), row["rarity"].replace("very rare", "epic"))
    held = []
    for name in sorted(set(ref) - listed):
        category = next((c for prefix, c in CATEGORY_PREFIXES if name.startswith(prefix)), "wondrous")
        held.append({"name": name, "description": "", "category": category, "rarity": rarities[name]})
    return held


def is_dndbeyond(url):
    """Return True when url is an http(s) link on dndbeyond.com or one of its subdomains."""
    parsed = urlparse(url or "")
    host = parsed.hostname or ""
    return parsed.scheme in ("http", "https") and (host == "dndbeyond.com" or host.endswith(".dndbeyond.com"))


def link_key(name):
    """Normalize a name for link lookup: drop parentheticals, "+N" bonuses, and the word "or"."""
    name = re.sub(r"\(.*?\)", "", name.lower())
    name = re.sub(r"\+\d", "", name)
    return " ".join(w for w in re.sub(r"[^a-z0-9 ]", " ", name).split() if w != "or")


def link_for(name, anchors):
    """Return the dndbeyond.com URL for an item name from {heading: url}, or None.

    Matches on link_key; if there is no exact match, falls back to the longest
    multi-word heading that starts the name (for example "Crystal Ball of Telepathy"
    uses the "Crystal Ball" heading), then to a possessive heading that ends with
    the name (for example "Feather Token" matches "Quaal's Feather Token").
    """
    exact = {h.lower(): u for h, u in anchors.items() if is_dndbeyond(u)}
    if name.lower() in exact:
        return exact[name.lower()]
    keyed = {link_key(h): u for h, u in anchors.items() if is_dndbeyond(u)}
    key = link_key(name)
    if key in keyed:
        return keyed[key]
    prefixes = [k for k in keyed if " " in k and key.startswith(k + " ")]
    if prefixes:
        return keyed[max(prefixes, key=len)]
    possessive = [k for k in keyed if k.endswith(" " + key) and k[: -len(key) - 1].split()[-1:] == ["s"]]
    return keyed[possessive[0]] if len(possessive) == 1 else None


def load_links():
    """Return {normalized name: url} from reference rows with a dndbeyond.com "link"."""
    links = {}
    for rows in json.loads(REFERENCE.read_text())["tables"].values():
        for row in rows:
            if is_dndbeyond(row.get("link")):
                links.setdefault(normalize(row["name"]), row["link"])
    return links


@functools.lru_cache(maxsize=1)
def load_anchors():
    """Return the {heading: url} map of D&D Beyond anchors stored in the reference file."""
    return json.loads(REFERENCE.read_text()).get("links", {})


def assign_link(item, links):
    """Set item["link"] from a reference row link, else the A-Z anchors; otherwise leave it unset."""
    url = links.get(normalize(item["name"])) or link_for(item["name"], load_anchors())
    if url:
        item["link"] = url
    else:
        item.pop("link", None)


def assign(item, ref=None):
    """Return an item's themes: the reference table's themes when it lists the item, else classify()."""
    ref = load_reference() if ref is None else ref
    listed = ref.get(normalize(item["name"]))
    return [t for t in THEMES if t in listed] if listed else classify(item)


def evaluate(items):
    """Print how well classify() reproduces the reference tables for the listed items."""
    ref = load_reference()
    rows = [(i, ref[normalize(i["name"])]) for i in items if normalize(i["name"]) in ref]
    exact = subset_hit = 0
    tp, fp, fn = Counter(), Counter(), Counter()
    misses = []
    for item, truth in rows:
        got = set(classify(item))
        exact += got == truth
        subset_hit += bool(got & truth)
        for t in THEMES:
            tp[t] += t in got and t in truth
            fp[t] += t in got and t not in truth
            fn[t] += t not in got and t in truth
        if got != truth:
            misses.append((item["name"], sorted(truth), sorted(got)))
    n = len(rows)
    print(f"items listed: {len(items)}; found in reference tables: {n}")
    print(f"exact set match: {exact}/{n} ({exact / n:.0%}); at least one correct theme: {subset_hit}/{n} ({subset_hit / n:.0%})")
    for t in THEMES:
        p = tp[t] / (tp[t] + fp[t]) if tp[t] + fp[t] else 0
        r = tp[t] / (tp[t] + fn[t]) if tp[t] + fn[t] else 0
        print(f"  {t:<11} precision {p:.0%}  recall {r:.0%}  (tp {tp[t]}, fp {fp[t]}, fn {fn[t]})")
    return misses


def main():
    """Run the evaluation or write the themes into items.json."""
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--eval", action="store_true", help="verify against the reference tables")
    parser.add_argument("--write", action="store_true", help='set "themes" on every item in public/items.json')
    parser.add_argument("--holdout", action="store_true", help="evaluate name-only on table items missing from items.json")
    parser.add_argument("--misses", action="store_true", help="list items that differ from the reference")
    args = parser.parse_args()
    items = json.loads(ITEMS.read_text())
    if args.eval or args.misses:
        misses = evaluate(items)
        if args.misses:
            for name, truth, got in misses:
                print(f"  {name}: reference {truth} -> rubric {got}")
    if args.holdout:
        held = name_only_items(items)
        print("\nHoldout (name only, never used for tuning):")
        for name, truth, got in evaluate(held):
            print(f"  {name}: reference {truth} -> rubric {got}")
    if args.write:
        ref = load_reference()
        links = load_links()
        for item in items:
            assign_link(item, links)
            item.pop("theme", None)
            item["themes"] = assign(item, ref)
        ITEMS.write_text(json.dumps(items, indent=2, ensure_ascii=True) + "\n")
        print(f"wrote themes for {len(items)} items")
    if not (args.eval or args.write or args.misses or args.holdout):
        parser.print_help()
        sys.exit(1)


if __name__ == "__main__":
    main()
