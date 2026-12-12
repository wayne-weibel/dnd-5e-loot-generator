import { describe, expect, it } from 'vitest'
import { Validator } from 'jsonschema'
import type { Schema } from 'jsonschema'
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
})
