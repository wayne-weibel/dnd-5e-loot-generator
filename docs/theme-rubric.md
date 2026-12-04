# Treasure Theme Rubric

Rule for assigning `themes` (one or more of `arcana`, `armaments`, `implements`, `relics`) to a magic item. It is derived from the DMG 2024 Treasure Themes definitions and the item lists in the Random Magic Items tables (saved in [theme-reference.json](./theme-reference.json)). The executable form is [scripts/classify-themes.py](../scripts/classify-themes.py); the script is authoritative if this page and the code differ.

## Definitions

| Theme | DMG definition | What the listed items have in common |
| --- | --- | --- |
| Arcana | Magic items of an eldritch or esoteric nature | Spellcasting and spell storage (wands, staffs, scrolls, potions), elemental/extraplanar power, mind and illusion effects, invisibility, flight, extradimensional spaces, transformation |
| Armaments | Magic items useful in battle | Weapons, armor, shields, ammunition, "+N" gear, giant-strength and combat-boost items, martial horns |
| Implements | Magic items that focus on utility | Exploration and movement (boots, gloves, rope, carpets, climbing/swimming/water breathing), containers (bags, holes, haversacks), dusts, oils, glue, tools, minor common/uncommon trinkets |
| Relics | Magic items with religious origins or purposes | Healing and restoration, resurrection, resistance and protection from poison/evil, holy or clerical weapons (maces, Holy Avenger), staffs, prayer and spirit items |

## Rule

An item can have several themes: 132 of 353 items in the reference tables appear under more than one.

1. Score each theme from 0 up using category, name, rarity, and description.
2. Assign every theme that scores 3 or more.
3. If no theme reaches 3, assign the single highest-scoring theme (ties go to the order Arcana, Armaments, Implements, Relics).

| Signal | Points |
| --- | --- |
| Category `armor` or `weapons` | Armaments +4 |
| Category `wands` or `potions` | Arcana +3 |
| Category `staffs` or `scrolls` | Arcana +3, Relics +3 |
| Category `rods` | Arcana +1 |
| Common or uncommon `wondrous`, `potions`, `rings` | Implements +3, Arcana +3 |
| Name matches a combat term (sword, axe, bow, shield, mail, ammunition, giant strength, ring of protection) | Armaments +3 to +4 |
| Name matches a spell/esoteric term (spell, elemental, planes, wish, invisibility, telepathy, illusion, flying, bag of, dust, glue, sphere) | Arcana +3 to +4 |
| Name matches a utility term (boots, gloves, rope, haversack, carpet, broom, climbing, swimming, water breathing, languages) | Implements +3 to +4 |
| Name matches a religious/restorative term (heal, health, resurrect, holy, periapt, resistance, mace, prayer) | Relics +3 to +4 |
| Description keywords for a theme | +1 per distinct keyword, at most +2 per theme |
| Potion of healing | Remove the potion Arcana +3 (it is Implements and Relics) |
| Ioun Stone | All four themes |

Description keywords alone can never reach the threshold; they only break ties and reinforce a name or category signal.

## Links

`link` is optional on both reference rows and items. [theme-reference.json](./theme-reference.json) is built by `scripts/build-theme-reference.py` from a saved copy of the D&D Beyond DMG Random Magic Items page (`docs/random-magic-items.html`); every row's `link` is its `dndbeyond.com/magic-items/...` URL, and names are ASCII. The extractor copies the link to items with the same name, falling back to the top-level `links` map for variants (for example Weapon, +1). Five SRD items that the DMG tables name differently (Apparatus of the Crab, Dragon Orb, Efficient Quiver, Iron Bands, Mysterious Deck) are linked through the `SRD_ALIASES` table in the builder, so every item has a link.

## Verification

Run `python3 scripts/classify-themes.py --eval --holdout`.

| Check | Items | Exact theme-set match | At least one correct theme |
| --- | --- | --- | --- |
| Items in `public/items.json` that appear in the reference tables (tuned on these) | 303 of 317 | 72% | 99% |
| Table items not in `public/items.json`, classified from name and rarity only (never used for tuning) | 94 | 43% | 87% |

Per-theme results on the 303 listed items (precision/recall): Arcana 85%/97%, Armaments 98%/98%, Implements 71%/94%, Relics 91%/87%.

Known limits:

- The 94 holdout items are mostly non-SRD (Tasha's, Xanathar's, Eberron) and are scored without descriptions, so that figure is a floor.
- Armaments recall on the holdout is 50% and Relics 29% because those names lack the combat or religious keywords above.
- The 14 listed items not found in the tables use different names there (for example "Quaal's Feather Token", "Heward's Handy Haversack"); their themes are rubric output, not table lookups.
- The rubric over-assigns Implements to common and uncommon items.
- When an item is named in the reference tables, the table is the ground truth and should override the rubric.
