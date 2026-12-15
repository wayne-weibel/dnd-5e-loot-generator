import { describe, expect, it } from 'vitest'
import { Validator } from 'jsonschema'
import type { Schema } from 'jsonschema'
import { getSpellScrollLevel } from '../../src/services/treasureRoller'
import itemsJson from '../../public/items.json?raw'
import spellsJson from '../../public/spells.json?raw'
import schemaJson from '../../public/spells.schema.json?raw'

/**
 * Parses a JSON module imported through Vite's `?raw` loader.
 * @param raw Raw file contents.
 * @returns The parsed JSON value.
 */
function parseJson(raw: string): unknown {
  return JSON.parse(raw)
}

/**
 * Returns whether every character in text is ASCII.
 * @param text Text to inspect.
 * @returns True when the text contains no non-ASCII characters.
 */
function isAscii(text: string): boolean {
  return [...text].every((character) => character.charCodeAt(0) <= 0x7f)
}

describe('spells data', () => {
  it('validates against spells.schema.json', () => {
    const validator = new Validator()
    const result = validator.validate(parseJson(spellsJson), parseJson(schemaJson) as Schema)

    expect(result.errors).toEqual([])
    expect(result.valid).toBe(true)
  })

  it('is ASCII-only', () => {
    expect(isAscii(spellsJson)).toBe(true)
  })

  it('provides a spell for every spell-scroll level in the item data', () => {
    const items = parseJson(itemsJson) as Array<{ name: string; category: string }>
    const spells = parseJson(spellsJson) as Array<{ level: number }>
    const levels = new Set(spells.map(({ level }) => level))
    const scrollLevels = items
      .filter(({ category }) => category === 'scrolls')
      .map(({ name }) => getSpellScrollLevel(name))
      .filter((level): level is number => level !== null)

    expect(scrollLevels.length).toBeGreaterThan(0)
    for (const level of scrollLevels) {
      expect(levels.has(level)).toBe(true)
    }
  })
})
