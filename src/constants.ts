/**
 * Static configuration shared across the treasure generator.
 */

import type { ItemRarity } from './types'

/** Theme value that matches every magic item and object. */
export const ANY_THEME = 'any'

/** Human-readable labels for the valuable-object subcategories. */
export const objectCategoryLabels: Record<string, string> = {
  'gemstones': 'Gemstones',
  'trade-bars': 'Trade Bars',
  'trade-goods': 'Trade Goods',
  'art-objects': 'Art Objects',
}

/** Stable display order for the valuable-object subcategories. */
export const objectCategoryOrder = ['gemstones', 'trade-bars', 'trade-goods', 'art-objects']

/** Accepted fractional challenge ratings and their numeric values. */
export const fractionalChallengeRatings = new Map([
  ['1/8', 0.125],
  ['1/4', 0.25],
  ['1/2', 0.5],
])

/**
 * Conversion order and values (in copper pieces) for turning GP into smaller
 * denominations.
 */
export const conversionDenominations = [
  { denomination: 'PP', copperValue: 1000 },
  { denomination: 'SP', copperValue: 10 },
  { denomination: 'CP', copperValue: 1 },
] as const

/** Every rarity the item data may contain. */
export const itemRarities = new Set<ItemRarity>([
  'common',
  'uncommon',
  'rare',
  'epic',
  'legendary',
  'artifact',
])
