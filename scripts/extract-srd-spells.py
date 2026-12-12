#!/usr/bin/env python3
"""Extract spells from the D&D 5e SRD 5.2.1 PDF into JSON.

Each spell is emitted as {name, level, school, classes, castingTime, ritual,
range, components, duration, concentration, description, higherLevels} (the
dnd-5e-loot-generator spells schema). The PDF uses two text columns per page, so
each column is cropped and read separately by scripts/extract-srd-items.py's
page_lines, which also converts all text to ASCII.

Usage:
    extract-srd-spells.py PDF [--first 107] [--last 175] [--out spells.json] [--preview N]

Requires `pdftotext` (poppler). Prints the spell count to stderr; with
--preview N, also prints the first N spells as JSON to stdout.
"""
import argparse
import importlib.util
import json
import re
import sys
from pathlib import Path

SCHOOLS = {
    "abjuration", "conjuration", "divination", "enchantment",
    "evocation", "illusion", "necromancy", "transmutation",
}
CLASSES = {"bard", "cleric", "druid", "paladin", "ranger", "sorcerer", "warlock", "wizard"}
PAGE_NUM = re.compile(r"^\d{3}$")
HEADER = re.compile(r"^(Level \d+ [A-Z][a-z]+|[A-Z][a-z]+ Cantrip)\b")
FIELD = re.compile(r"^(Casting Time|Range|Components?|Duration):\s*(.*)$")
HIGHER = re.compile(r"(Using a Higher-Level Spell Slot|Cantrip Upgrade)\.\s*(.*)", re.S)
DURATION = re.compile(
    r"^(?:Instantaneous|Special|Until dispelled(?: or triggered)?|"
    r"(?:Concentration,? )?(?:up to )?\d+ (?:rounds?|minutes?|hours?|days?))$",
    re.I,
)


def load_items_module():
    """Import scripts/extract-srd-items.py (its name is not a valid module name).

    Reusing its page_lines keeps the two-column PDF cropping and ASCII
    normalization identical to the item extractor.
    """
    spec = importlib.util.spec_from_file_location(
        "extract_srd_items", Path(__file__).with_name("extract-srd-items.py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


ITEMS = load_items_module()


def clean_lines(lines):
    """Return lines with page-number footers and their surrounding blank runs removed."""
    out = []
    i, n = 0, len(lines)
    while i < n:
        if PAGE_NUM.match(lines[i].strip()):
            while out and out[-1].strip() == "":
                out.pop()
            i += 1
            while i < n and lines[i].strip() == "":
                i += 1
            continue
        out.append(lines[i])
        i += 1
    return out


def find_headers(lines):
    """Return (header_start, header_end, header_text) for each spell header.

    A header is a level/school line (possibly wrapped onto a second line) whose
    next non-blank line starts the casting-time block.
    """
    headers = []
    for i, line in enumerate(lines):
        if not HEADER.match(line.strip()):
            continue
        j = i + 1
        text = line.strip()
        while text.count("(") > text.count(")") and j < len(lines):
            text += " " + lines[j].strip()
            j += 1
        k = j
        while k < len(lines) and lines[k].strip() == "":
            k += 1
        if k < len(lines) and lines[k].strip().startswith("Casting Time:"):
            headers.append((i, j, text))
    return headers


def name_line(lines, header_start):
    """Return (line_index, name) for the spell title just above a header."""
    j = header_start - 1
    while j >= 0 and lines[j].strip() == "":
        j -= 1
    return j, lines[j].strip()


def label_index(lines, start, stop, name):
    """Return (index, value) of the first `name:` label between start and stop."""
    pattern = re.compile(rf"^{name}:\s*(.*)$")
    for i in range(start, stop):
        match = pattern.match(lines[i].strip())
        if match:
            return i, match.group(1).strip()
    return None, ""


def collect(lines, start, stop):
    """Join the non-blank lines in the half-open range start..stop."""
    return [lines[i].strip() for i in range(start, stop) if lines[i].strip()]


def field_values(lines, header_end, stop):
    """Return ({field: value}, body_start) for a spell's stat block.

    Continuation lines (including ones separated by page-break noise) are
    appended to the preceding field value until the next field label.
    """
    ct_i, ct = label_index(lines, header_end, stop, "Casting Time")
    r_i, r = label_index(lines, ct_i, stop, "Range")
    c_i, c = label_index(lines, r_i, stop, "Components?")
    d_i, d = label_index(lines, c_i, stop, "Duration")
    values = {
        "Casting Time": " ".join([ct] + collect(lines, ct_i + 1, r_i)),
        "Range": " ".join([r] + collect(lines, r_i + 1, c_i)),
        "Components": " ".join([c] + collect(lines, c_i + 1, d_i)),
    }
    # Duration is last; consume continuation lines only until the value is complete.
    parts = [d]
    j = d_i + 1
    while j < stop and not DURATION.match(" ".join(parts)):
        if lines[j].strip():
            parts.append(lines[j].strip())
        j += 1
    values["Duration"] = " ".join(parts)
    return values, j


def paragraphs(lines, start, end):
    """Join blank-line-separated blocks into paragraphs, reflowing wrapped lines."""
    out, current = [], []
    for i in range(start, end):
        text = lines[i].strip()
        if text == "":
            if current:
                out.append(ITEMS.join(current))
                current = []
        else:
            current.append(text)
    if current:
        out.append(ITEMS.join(current))
    return out


def singular(unit):
    """Return a lowercase unit without its plural s (minutes -> minute)."""
    unit = unit.lower()
    return unit[:-1] if unit.endswith("s") else unit


def parse_casting_option(text):
    """Return one casting-time option object from text like "Action" or "8 hours (Enrichment)"."""
    label = None
    match = re.match(r"^(.*?)\s*\(([^)]*)\)$", text)
    if match:
        text, label = match.group(1).strip(), match.group(2).strip()
    if text == "Action":
        option = {"type": "action"}
    elif text == "Bonus Action":
        option = {"type": "bonus-action"}
    elif text.startswith("Bonus Action,"):
        option = {"type": "bonus-action", "trigger": text[len("Bonus Action,"):].strip()}
    elif text.startswith("Reaction,"):
        option = {"type": "reaction", "trigger": text[len("Reaction,"):].strip()}
    else:
        match = re.match(r"^(\d+) (minutes?|hours?)$", text)
        if not match:
            raise ValueError(f"Unrecognized casting time: {text!r}")
        option = {"type": "time", "amount": int(match.group(1)), "unit": singular(match.group(2))}
    if label:
        option["label"] = label
    return option


def parse_casting_time(text):
    """Return ({options: [...]}, ritual) from a casting-time value."""
    text = text.strip()
    ritual = False
    match = re.match(r"^(.*?) or Ritual$", text)
    if match:
        ritual = True
        text = match.group(1).strip()
    # A comma means the text is one option with a trigger clause, not an "or" list.
    parts = [text] if "," in text else re.split(r"\s+or\s+", text)
    return {"options": [parse_casting_option(part.strip()) for part in parts]}, ritual


def parse_range(text):
    """Return a range object from a range value."""
    text = text.strip()
    if text in {"Self", "Touch", "Sight", "Unlimited", "Special"}:
        return {"type": text.lower()}
    match = re.match(r"^(\d+) (feet|foot|miles?)$", text)
    if not match:
        raise ValueError(f"Unrecognized range: {text!r}")
    return {
        "type": "ranged",
        "amount": int(match.group(1)),
        "unit": "feet" if match.group(2) in ("feet", "foot") else "mile",
    }


def parse_components(text):
    """Return the components object from a components value."""
    head = text.split("(")[0]
    components = {
        "verbal": bool(re.search(r"\bV\b", head)),
        "somatic": bool(re.search(r"\bS\b", head)),
        "material": bool(re.search(r"\bM\b", head)),
    }
    match = re.search(r"\bM\s*\((.*)\)", text, re.S)
    if match:
        components["materialDescription"] = match.group(1).strip()
    return components


def parse_duration(text):
    """Return (duration object, concentration) from a duration value."""
    text = text.strip()
    concentration = text.lower().startswith("concentration")
    if concentration:
        text = re.sub(r"^Concentration,?\s*", "", text, flags=re.I).strip()
    if text == "Instantaneous":
        return {"type": "instantaneous"}, concentration
    if text == "Special":
        return {"type": "special"}, concentration
    if text == "Until dispelled":
        return {"type": "until-dispelled"}, concentration
    if text == "Until dispelled or triggered":
        return {"type": "until-dispelled", "endsOnTrigger": True}, concentration
    up_to = False
    if text.lower().startswith("up to "):
        up_to = True
        text = text[6:].strip()
    match = re.match(r"^(\d+) (rounds?|minutes?|hours?|days?)$", text)
    if not match:
        raise ValueError(f"Unrecognized duration: {text!r}")
    return {
        "type": "timed",
        "amount": int(match.group(1)),
        "unit": singular(match.group(2)),
        "upTo": up_to,
    }, concentration


def parse_header(text):
    """Return (level, school, classes) from a level/school header line."""
    match = re.match(
        r"^(?:Level (\d+) ([A-Za-z]+)|([A-Za-z]+) Cantrip)\s*\(([^)]*)\)$", text.strip())
    if not match:
        raise ValueError(f"Unrecognized header: {text!r}")
    level = int(match.group(1)) if match.group(1) else 0
    school = (match.group(2) or match.group(3)).lower()
    classes = sorted({name.strip().lower() for name in match.group(4).split(",")})
    if school not in SCHOOLS:
        raise ValueError(f"Unknown school: {school!r}")
    if not classes or not set(classes) <= CLASSES:
        raise ValueError(f"Unknown classes: {classes!r}")
    return level, school, classes


def extract(pdf, first, last):
    """Extract all spells from pages first..last of pdf as a list of dicts."""
    lines = clean_lines(ITEMS.page_lines(pdf, first, last))
    headers = find_headers(lines)
    spells = []
    for index, (header_start, header_end, header_text) in enumerate(headers):
        _, name = name_line(lines, header_start)
        stop = name_line(lines, headers[index + 1][0])[0] if index + 1 < len(headers) else len(lines)
        values, body_start = field_values(lines, header_end, stop)
        level, school, classes = parse_header(header_text)
        casting_time, ritual = parse_casting_time(values["Casting Time"])
        components = parse_components(values["Components"])
        duration, concentration = parse_duration(values["Duration"])
        while body_start < stop and lines[body_start].strip() == "":
            body_start += 1
        description, higher = [], None
        for paragraph in paragraphs(lines, body_start, stop):
            match = HIGHER.match(paragraph) or HIGHER.search(paragraph)
            if match and higher is None:
                before = paragraph[:match.start()].strip()
                if before:
                    description.append(before)
                higher = match.group(2).strip()
            else:
                description.append(paragraph)
        spell = {
            "name": name,
            "level": level,
            "school": school,
            "classes": classes,
            "castingTime": casting_time,
            "ritual": ritual,
            "range": parse_range(values["Range"]),
            "components": components,
            "duration": duration,
            "concentration": concentration,
            "description": "\n\n".join(description),
        }
        if higher:
            spell["higherLevels"] = higher
        spells.append(spell)
    return spells


def main():
    """CLI entry point."""
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("pdf")
    parser.add_argument("--first", type=int, default=107)
    parser.add_argument("--last", type=int, default=175)
    parser.add_argument("--out", default="spells.json")
    parser.add_argument("--preview", type=int, default=0, help="print the first N spells to stdout")
    args = parser.parse_args()
    spells = extract(args.pdf, args.first, args.last)
    with open(args.out, "w", encoding="utf-8") as fh:
        json.dump(spells, fh, indent=2)
        fh.write("\n")
    print(f"{len(spells)} spells -> {args.out}", file=sys.stderr)
    if args.preview:
        print(json.dumps(spells[:args.preview], indent=2))


if __name__ == "__main__":
    main()
