/**
 * Validation and parsing helpers for the JSON data loaded by the generator.
 *
 * Parsing is kept separate from layout so components never touch raw JSON.
 */

import { fractionalChallengeRatings, itemRarities } from '../constants'
import type { ItemRarity, ItemsSchema, MagicItem, Spell, ValuableObject } from '../types'

/**
 * Parses the public magic-item data needed by the generator.
 * @param value Parsed JSON data.
 * @returns Valid magic items with theme and rarity metadata.
 * @throws If any required item field is invalid.
 */
export function parseMagicItems(value: unknown): MagicItem[] {
  if (!Array.isArray(value)) {
    throw new Error('The items data is not a valid JSON array.')
  }

  return value.map((entry, index) => {
    if (typeof entry !== 'object' || entry === null) {
      throw new Error(`Magic item ${index + 1} is not a valid object.`)
    }

    const item = entry as Record<string, unknown>
    const { name, description, rarity, category, themes, link } = item

    if (
      typeof name !== 'string'
      || typeof rarity !== 'string'
      || !itemRarities.has(rarity as ItemRarity)
      || typeof category !== 'string'
      || !Array.isArray(themes)
      || !themes.every((theme): theme is string => typeof theme === 'string')
      || (description !== undefined && typeof description !== 'string')
      || (link !== undefined && typeof link !== 'string')
    ) {
      throw new Error(`Magic item ${index + 1} has invalid required fields.`)
    }

    return {
      name,
      rarity: rarity as ItemRarity,
      category,
      themes,
      ...(typeof description === 'string' ? { description } : {}),
      ...(typeof link === 'string' ? { link } : {}),
    }
  })
}

/**
 * Parses the public valuables data used for coin substitution.
 * @param value Parsed JSON data.
 * @returns Objects with valid names, themes, and GP values.
 * @throws If any required object field is invalid.
 */
export function parseValuableObjects(value: unknown): ValuableObject[] {
  if (!Array.isArray(value)) {
    throw new Error('The objects data is not a valid JSON array.')
  }

  return value.map((entry, index) => {
    if (typeof entry !== 'object' || entry === null) {
      throw new Error(`Valuable object ${index + 1} is not a valid object.`)
    }

    const object = entry as Record<string, unknown>
    const { name, description, category, themes, value: goldValue } = object

    if (
      typeof name !== 'string'
      || typeof description !== 'string'
      || typeof category !== 'string'
      || !Array.isArray(themes)
      || !themes.every((theme): theme is string => typeof theme === 'string')
      || typeof goldValue !== 'number'
      || !Number.isFinite(goldValue)
      || goldValue < 0
    ) {
      throw new Error(`Valuable object ${index + 1} has invalid required fields.`)
    }

    return { name, description, category, themes, value: goldValue }
  })
}

/**
 * Parses the public spell data used to populate spell scrolls.
 * @param value Parsed JSON data.
 * @returns Valid spells with a name, level from 0 to 9, and optional description.
 * @throws If any required spell field is invalid.
 */
export function parseSpells(value: unknown): Spell[] {
  if (!Array.isArray(value)) {
    throw new Error('The spells data is not a valid JSON array.')
  }

  return value.map((entry, index) => {
    if (typeof entry !== 'object' || entry === null) {
      throw new Error(`Spell ${index + 1} is not a valid object.`)
    }

    const spell = entry as Record<string, unknown>
    const { name, level, description } = spell

    if (
      typeof name !== 'string'
      || name.trim() === ''
      || typeof level !== 'number'
      || !Number.isInteger(level)
      || level < 0
      || level > 9
      || (description !== undefined && typeof description !== 'string')
    ) {
      throw new Error(`Spell ${index + 1} has invalid required fields.`)
    }

    return {
      name,
      level,
      ...(typeof description === 'string' ? { description } : {}),
    }
  })
}

/**
 * Reads the supported theme values from the items JSON schema.
 * @param value Parsed schema data.
 * @returns Theme names defined by the schema.
 * @throws If the schema is missing valid theme options.
 */
export function getThemeOptions(value: unknown): string[] {
  if (typeof value !== 'object' || value === null) {
    throw new Error('The items schema is not a valid JSON object.')
  }

  const schema = value as ItemsSchema
  const themeEnum = schema.items?.properties?.themes?.items?.enum

  if (!Array.isArray(themeEnum)) {
    throw new Error('The items schema does not define theme options.')
  }

  return themeEnum.reduce<string[]>((themes, theme) => {
    if (typeof theme !== 'string') {
      throw new Error('The items schema contains an invalid theme option.')
    }

    themes.push(theme)
    return themes
  }, [])
}

/**
 * Parses supported whole-number and fractional challenge ratings.
 * @param input User-entered challenge rating.
 * @returns The numeric challenge rating, or null when the input is unsupported.
 */
export function parseChallengeRating(input: string): number | null {
  const normalized = input.trim()
  const fractionalRating = fractionalChallengeRatings.get(normalized)

  if (fractionalRating !== undefined) {
    return fractionalRating
  }

  if (normalized === '') {
    return null
  }

  if (/^(?:0?\.125|0?\.25|0?\.5)$/.test(normalized)) {
    return Number(normalized)
  }

  if (!/^\d+$/.test(normalized)) {
    return null
  }

  const numericRating = Number(normalized)

  return numericRating <= 30 ? numericRating : null
}
