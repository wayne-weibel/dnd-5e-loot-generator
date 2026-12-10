/**
 * Runtime JSON loading for the generator.
 *
 * These functions contain every fetch the app performs, so hooks stay focused
 * on React state and components never deal with network concerns.
 */

import { getThemeOptions, parseMagicItems, parseValuableObjects } from './lootDataService'
import type { MagicItem, ValuableObject } from '../types'

/**
 * Loads schema-defined themes and magic items for generation.
 * @param signal Abort signal used to cancel the requests on unmount.
 * @returns The validated theme options and magic items.
 * @throws If either request fails, or the data is missing valid entries.
 */
export async function fetchLootData(
  signal: AbortSignal,
): Promise<{ themes: string[]; items: MagicItem[] }> {
  const [schemaResponse, itemsResponse] = await Promise.all([
    fetch(`${import.meta.env.BASE_URL}items.schema.json`, { signal }),
    fetch(`${import.meta.env.BASE_URL}items.json`, { signal }),
  ])

  if (!schemaResponse.ok) {
    throw new Error(`Could not load theme options (${schemaResponse.status}).`)
  }

  if (!itemsResponse.ok) {
    throw new Error(`Could not load magic items (${itemsResponse.status}).`)
  }

  const schema: unknown = await schemaResponse.json()
  const itemData: unknown = await itemsResponse.json()
  const themes = getThemeOptions(schema)
  const items = parseMagicItems(itemData)

  if (themes.length === 0) {
    throw new Error('The items schema does not contain any theme options.')
  }

  if (items.length === 0) {
    throw new Error('The magic-item data does not contain any items.')
  }

  return { themes, items }
}

/**
 * Loads and validates the object data used for coin substitution.
 * @param signal Abort signal used to cancel the request on unmount.
 * @returns The validated valuable objects.
 * @throws If the request fails, or the data is missing valid entries.
 */
export async function fetchValuableObjects(
  signal: AbortSignal,
): Promise<ValuableObject[]> {
  const response = await fetch(`${import.meta.env.BASE_URL}objects.json`, { signal })

  if (!response.ok) {
    throw new Error(`Could not load objects (${response.status}).`)
  }

  const data: unknown = await response.json()
  const objects = parseValuableObjects(data)

  if (objects.length === 0) {
    throw new Error('The objects data does not contain any valuables.')
  }

  return objects
}
