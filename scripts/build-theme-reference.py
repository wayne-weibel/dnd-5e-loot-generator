#!/usr/bin/env python3
"""Rebuild docs/theme-reference.json from a saved D&D Beyond DMG 2024 Random Magic Items page.

Save https://www.dndbeyond.com/sources/dnd/dmg-2024/random-magic-items as HTML
(default docs/random-magic-items.html). Each Arcana/Armaments/Implements/Relics
rarity table supplies rows {rarity, name, link}; "link" is the row's
dndbeyond.com item URL and is omitted when the row has none. Names are ASCII.

Usage:
    python3 scripts/build-theme-reference.py [--html FILE] [--out docs/theme-reference.json]
"""

import argparse
import html
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
THEMES = ["arcana", "armaments", "implements", "relics"]
ASCII_MAP = str.maketrans({
    "\u2018": "'", "\u2019": "'", "\u201c": '"', "\u201d": '"',
    "\u2013": "-", "\u2014": "--", "\u2212": "-", "\u00d7": "x",
    "\u2026": "...", "\u00a0": " ",
})


# SRD item names that the DMG tables rename, mapped to their D&D Beyond pages.
SRD_ALIASES = {
    "Apparatus of the Crab": "https://www.dndbeyond.com/magic-items/9228348-apparatus-of-kwalish",
    "Dragon Orb": "https://www.dndbeyond.com/magic-items/9228912-orb-of-dragonkind",
    "Efficient Quiver": "https://www.dndbeyond.com/magic-items/5367-quiver-of-ehlonna",
    "Iron Bands": "https://www.dndbeyond.com/magic-items/9228805-iron-bands-of-bilarro",
    "Mysterious Deck": "https://www.dndbeyond.com/magic-items/9228421-deck-of-many-things",
}


def to_ascii(text):
    """Replace typographic characters and fail if anything non-ASCII remains."""
    text = html.unescape(text).translate(ASCII_MAP)
    text.encode("ascii")
    return " ".join(text.split())


def strip_tags(fragment):
    """Return the ASCII text content of an HTML fragment."""
    return to_ascii(re.sub(r"<[^>]+>", "", fragment))


def parse_tables(page):
    """Return {theme: [row]} from the saved page; rows are {rarity, name, link?}."""
    tables, theme, rarity = {t: [] for t in THEMES}, None, None
    pattern = r"<h3[^>]*>(.*?)</h3>|<tr[^>]*>(.*?)</tr>"
    for heading, row in re.findall(pattern, page, re.S):
        if heading:
            match = re.match(r"(\w+)\u2014(Common|Uncommon|Rare|Very Rare|Legendary)$", strip_tags(heading).replace("--", "\u2014"), re.I)
            if match and match.group(1).lower() in tables:
                theme, rarity = match.group(1).lower(), match.group(2).lower()
            continue
        cells = re.findall(r"<td[^>]*>(.*?)</td>", row, re.S)
        if theme and len(cells) == 2:
            item = {"rarity": rarity, "name": strip_tags(cells[1])}
            href = re.search(r'href="(https://www\.dndbeyond\.com/[^"]+)"', cells[1])
            if href:
                item["link"] = href.group(1)
            tables[theme].append(item)
    return tables


def main():
    """Parse the saved page and write the reference file."""
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--html", default=str(ROOT / "docs" / "random-magic-items.html"))
    parser.add_argument("--out", default=str(ROOT / "docs" / "theme-reference.json"))
    args = parser.parse_args()
    tables = parse_tables(Path(args.html).read_text(encoding="utf-8"))
    links = {}
    for rows in tables.values():
        for row in rows:
            if "link" in row:
                links.setdefault(row["name"], row["link"])
    links.update(SRD_ALIASES)
    data = {
        "source": "D&D 2024 Dungeon Master's Guide, Random Magic Items (Arcana/Armaments/Implements/Relics Tables), parsed from a saved D&D Beyond page",
        "definitions": {
            "arcana": "Gemstones plus magic items of an eldritch or esoteric nature",
            "armaments": "Coins or trade bars plus magic items that are useful in battle",
            "implements": "Coins, trade bars, or trade goods plus magic items that focus on utility",
            "relics": "Art objects plus magic items that have religious origins or purposes",
        },
        "links": links,
        "tables": tables,
    }
    Path(args.out).write_text(json.dumps(data, indent=1, ensure_ascii=True) + "\n")
    total = sum(len(r) for r in tables.values())
    linked = sum("link" in r for rows in tables.values() for r in rows)
    print(f"{total} rows ({linked} linked), {len(links)} names -> {args.out}", file=sys.stderr)


if __name__ == "__main__":
    main()
