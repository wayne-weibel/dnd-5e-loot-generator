#!/usr/bin/env python3
"""Extract magic items from the D&D 5e SRD 5.2.1 PDF into JSON.

Each item is emitted as {name, description, attunement, themes, rarity, category, value}
(the dnd-5e-loot-generator items schema; themes come from scripts/classify-themes.py: the DMG tables, else the rubric). The PDF uses two text columns per
page, so each column is cropped and read separately with `pdftotext`. All text
is converted to ASCII (curly quotes, dashes, bullets, etc. are replaced).

Usage:
    extract-srd-items.py PDF [--first 209] [--last 253] [--out items.json] [--preview N]

Requires `pdftotext` (poppler). Prints the item count to stderr; with
--preview N, also prints the first N items as JSON to stdout.
"""
import argparse
import importlib.util
import json
import re
import subprocess
import sys
import unicodedata
from pathlib import Path

TYPES = r"Wondrous Item|Armor|Weapon|Potion|Ring|Rod|Scroll|Staff|Wand"
CATEGORIES = {
    "Armor": "armor", "Weapon": "weapons", "Potion": "potions", "Ring": "rings",
    "Rod": "rods", "Scroll": "scrolls", "Staff": "staffs", "Wand": "wands",
    "Wondrous Item": "wondrous",
}
RARITIES = r"Common|Uncommon|Rare|Very Rare|Legendary|Artifact|Varies|Rarity"
TYPE_LINE = re.compile(rf"^(?:{TYPES})\b.*(?:{RARITIES})|^(?:{TYPES}) \(")
TYPE_PREFIX = re.compile(rf"^({TYPES})\s*(\([^)]*\))?,?\s*")
SINGLE_RARITY = re.compile(r"Common|Uncommon|Rare|Very Rare|Legendary|Artifact")
RARITY_RENAMES = {"Very Rare": "Epic"}
# Value in GP by lowercased rarity (SRD "Magic Item Rarities and Values"); artifacts are priceless and get no value.
RARITY_VALUES = {"common": 100, "uncommon": 400, "rare": 4000, "epic": 40000, "legendary": 200000}
CONSUMABLE_CATEGORIES = {"potions", "scrolls"}
SPELL_SCROLL_SCRIBE_COSTS = {
    "cantrip": 15, "level 1": 25, "level 2": 100, "level 3": 150,
    "level 4": 1000, "level 5": 1500, "level 6": 10000, "level 7": 12500,
    "level 8": 15000, "level 9": 50000,
}
ASCII_MAP = str.maketrans({
    "\u2018": "'", "\u2019": "'", "\u201c": '"', "\u201d": '"',
    "\u2013": "-", "\u2014": "--", "\u2212": "-", "\u2022": "*",
    "\u00d7": "x", "\u2026": "...", "\u00a0": " ",
})


def to_ascii(text):
    """Return text with typographic characters replaced by ASCII equivalents.

    Known punctuation is mapped explicitly; any other non-ASCII character is
    decomposed (NFKD) and dropped if it still has no ASCII form.
    """
    text = unicodedata.normalize("NFKD", text.translate(ASCII_MAP))
    return text.encode("ascii", "ignore").decode("ascii")


def page_lines(pdf, first, last):
    """Return text lines for pages first..last, left column then right column per page.

    Args:
        pdf: Path to the SRD PDF.
        first: First page (1-based).
        last: Last page (inclusive).
    """
    width = subprocess.run(["pdfinfo", "-f", str(first), "-l", str(first), pdf],
                           capture_output=True, text=True, check=True).stdout
    page_w, page_h = (float(v) for v in re.search(r"size:\s+([\d.]+) x ([\d.]+)", width).groups())
    half = page_w / 2
    lines = []
    for page in range(first, last + 1):
        for x in (0, half):
            text = subprocess.run(
                ["pdftotext", "-f", str(page), "-l", str(page), "-x", str(int(x)), "-y", "0",
                 "-W", str(int(half)), "-H", str(int(page_h)), pdf, "-"],
                capture_output=True, text=True, check=True).stdout
            lines += [to_ascii(l.rstrip()) for l in text.splitlines()
                      if "System Reference Document" not in l and l.strip() != "\f"]
    return lines


def join(lines):
    """Join wrapped lines into one string, rejoining words hyphenated across lines."""
    out = ""
    for line in (l.strip() for l in lines):
        out = out[:-1] + line if out.endswith("-") and line[:1].islower() else (out + " " + line).strip()
    return out


def find_items(lines):
    """Return (title_start, type_line_index) for each item header in lines.

    A header is a type line preceded by a short title block (1-2 lines, not a sentence).
    """
    marks = []
    for i, line in enumerate(lines):
        if not TYPE_LINE.match(line):
            continue
        end = i - 1
        while end >= 0 and not lines[end].strip():
            end -= 1
        start = end
        while start >= 0 and lines[start].strip():
            start -= 1
        title = lines[start + 1:end + 1]
        if 1 <= len(title) <= 2 and not title[-1].rstrip().endswith((".", ":")) and len(join(title)) < 60:
            marks.append((start + 1, i))
    return marks


def build_item(lines, title_start, type_idx, end):
    """Build one schema item from the lines between its header and the next item."""
    type_text = lines[type_idx]
    body_start = type_idx + 1
    while True:
        if type_text.count("(") != type_text.count(")") or type_text.rstrip().endswith((",", "Very", "or")):
            nxt = body_start
        else:
            # A wrapped rarity list may continue after a blank line, e.g. "(+2), or Very Rare (+3)".
            nxt = body_start
            while nxt < end and not lines[nxt].strip():
                nxt += 1
            if nxt >= end or not lines[nxt].strip().startswith(("(", "or ")):
                break
        type_text += " " + lines[nxt].strip()
        body_start = nxt + 1
    paragraphs, current = [], []
    for line in lines[body_start:end]:
        if line.strip():
            current.append(line)
        elif current:
            paragraphs.append(join(current))
            current = []
    if current:
        paragraphs.append(join(current))
    attune = re.search(r"\(Requires Attunement\s*([^)]*)\)", type_text)
    attunement = {"hasAttunement": bool(attune)}
    if attune and attune.group(1).strip():
        attunement["description"] = attune.group(1).strip()
    rarity = TYPE_PREFIX.sub("", type_text)
    rarity = re.sub(r"\s*\(Requires Attunement[^)]*\)", "", rarity).strip()
    return {
        "name": join(lines[title_start:type_idx]),
        "description": "\n\n".join(paragraphs),
        "attunement": attunement,
        "rarity": rarity,
        "category": CATEGORIES[TYPE_PREFIX.match(type_text).group(1)],
    }


def variant(item, name, rarity):
    """Return a copy of item with a new name and rarity."""
    return {**item, "name": name, "rarity": rarity}


def table_variants(item):
    """Return [(name, rarity)] read from a variant table in the description.

    Tables are flattened to one cell per paragraph, so the variant name is the
    cell two before each rarity cell when it starts with the item's first word
    (Name, stat, Rarity), or the spell level right before it (Spell Scroll).
    """
    cells = item["description"].split("\n\n")
    first_word = item["name"].split()[0].rstrip("s")
    found = []
    for i, cell in enumerate(cells):
        if not SINGLE_RARITY.fullmatch(cell) or i < 2:
            continue
        prev = cells[i - 1]
        if cells[i - 2].startswith(first_word):
            found.append((cells[i - 2], cell))
        elif prev == "Cantrip" or prev.isdigit():
            found.append((f"{item['name']} ({'Cantrip' if prev == 'Cantrip' else 'Level ' + prev})", cell))
    return found


def inline_variants(item):
    """Return [(name, rarity)] from inline variant paragraphs like "Anchor (Uncommon)."."""
    pattern = rf"(?:^|\. |\n)([A-Z][\w'-]*(?: [A-Z][\w'-]*){{0,3}}) \(({SINGLE_RARITY.pattern})\)\."
    return [(f"{item['name']} ({m.group(1)})", m.group(2)) for m in re.finditer(pattern, item["description"])]


def split_rarities(item):
    """Split an item with several rarities into one listing per variant.

    Handles explicit lists ("Uncommon (+1), Rare (+2), or Very Rare (+3)",
    "Rare (Silver or Brass), Very Rare (Bronze), ...") and "Rarity Varies"
    items whose variants are in a table or inline paragraphs. Single-rarity
    items are returned unchanged.
    """
    if item["rarity"] == "Rarity Varies":
        found = table_variants(item) or inline_variants(item)
        return [variant(item, n, r) for n, r in found] or [item]
    parts = re.findall(rf"({SINGLE_RARITY.pattern})(?:\s*\(([^)]*)\))?", item["rarity"])
    if len(parts) < 2:
        return [item]
    base = re.sub(r",\s*\+1, \+2, or \+3$", "", item["name"])
    out = []
    for rarity, label in parts:
        for name in label.split(" or "):
            out.append(variant(item, f"{base}, {name}" if name.startswith("+") else f"{base} ({name})", rarity))
    return out


def item_value(item):
    """Return an item's GP purchase value, or None if it has no listed value.

    Spell scroll values are purchase prices, exactly double their scribe costs.
    Other consumables (potions, scrolls, and ammunition) are valued at half
    the rarity-based price; artifacts are priceless.
    """
    if item["category"] == "scrolls" and item["name"].startswith("Spell Scroll"):
        match = re.fullmatch(r"Spell Scroll \((Cantrip|Level [1-9])\)", item["name"], re.IGNORECASE)
        if not match:
            return None
        scribe_cost = SPELL_SCROLL_SCRIBE_COSTS[match.group(1).lower()]
        return scribe_cost * 2

    value = RARITY_VALUES.get(item["rarity"])
    if value is not None and (item["category"] in CONSUMABLE_CATEGORIES or item["name"].startswith("Ammunition")):
        value //= 2
    return value


def extract(pdf, first, last):
    """Extract all magic items from pages first..last of pdf as a list of dicts.

    Multi-rarity items are split into separate listings and "Very Rare" is
    renamed to "Epic"; rarities are lowercased to match the items schema.
    """
    lines = page_lines(pdf, first, last)
    marks = find_items(lines)
    ends = [m[0] for m in marks[1:]] + [len(lines)]
    items = [v for (s, t), e in zip(marks, ends) for v in split_rarities(build_item(lines, s, t, e))]
    classifier = load_classifier()
    ref = classifier.load_reference()
    links = classifier.load_links()
    for item in items:
        item["rarity"] = RARITY_RENAMES.get(item["rarity"], item["rarity"]).lower()
        item["themes"] = classifier.assign(item, ref)
        classifier.assign_link(item, links)
        value = item_value(item)
        if value is not None:
            item["value"] = value
    return items


def load_classifier():
    """Import scripts/classify-themes.py (its name is not a valid module name)."""
    spec = importlib.util.spec_from_file_location("classify_themes", Path(__file__).with_name("classify-themes.py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def main():
    """CLI entry point."""
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("pdf")
    parser.add_argument("--first", type=int, default=209)
    parser.add_argument("--last", type=int, default=253)
    parser.add_argument("--out", default="items.json")
    parser.add_argument("--preview", type=int, default=0, help="print the first N items to stdout")
    args = parser.parse_args()
    items = extract(args.pdf, args.first, args.last)
    with open(args.out, "w", encoding="utf-8") as fh:
        json.dump(items, fh, indent=2)
        fh.write("\n")
    print(f"{len(items)} items -> {args.out}", file=sys.stderr)
    if args.preview:
        print(json.dumps(items[:args.preview], indent=2))


if __name__ == "__main__":
    main()
