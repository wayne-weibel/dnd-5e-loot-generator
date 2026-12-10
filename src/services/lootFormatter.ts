/**
 * Number and rarity formatting shared by the preview and final-output views.
 */

import { objectCategoryOrder } from '../constants'
import type {
  CleanOutputObject,
  CoinConversion,
  CoinDenomination,
  ItemRarity,
} from '../types'

/**
 * Formats a gold value without unnecessary decimal places.
 * @param value Amount in GP.
 * @returns A locale-formatted gold value.
 */
export function formatGold(value: number): string {
  return new Intl.NumberFormat(undefined, {
    maximumFractionDigits: 2,
  }).format(value)
}

/**
 * Formats a GP-equivalent value as GP, SP, and CP denominations.
 * @param value Amount in GP.
 * @returns A formatted coin breakdown.
 */
export function formatCoinValue(value: number): string {
  const totalCopper = Math.round(value * 100)
  const goldPieces = Math.floor(totalCopper / 100)
  const silverPieces = Math.floor((totalCopper % 100) / 10)
  const copperPieces = totalCopper % 10
  const denominations = [
    goldPieces > 0 ? `${formatGold(goldPieces)} GP` : '',
    silverPieces > 0 ? `${silverPieces} SP` : '',
    copperPieces > 0 ? `${copperPieces} CP` : '',
  ].filter(Boolean)

  return denominations.length > 0 ? denominations.join(', ') : '0 GP'
}

/**
 * Formats a balance remaining in GP together with converted coin counts.
 * @param remainingGoldValue Balance remaining in GP.
 * @param convertedCoins Counts of converted PP, SP, and CP.
 * @returns A formatted purse containing each nonzero denomination.
 */
export function formatCoinPurse(
  remainingGoldValue: number,
  convertedCoins: CoinConversion['coins'],
): string {
  return formatCoinDenominations(remainingGoldValue, convertedCoins).join(', ')
}

/**
 * Formats coin balances as one entry per nonzero denomination.
 * @param remainingGoldValue Balance remaining in GP.
 * @param convertedCoins Counts of converted PP, SP, and CP.
 * @returns Each nonzero denomination as its own formatted string.
 */
export function formatCoinDenominations(
  remainingGoldValue: number,
  convertedCoins: CoinConversion['coins'],
): string[] {
  const remainingCopper = Math.round(remainingGoldValue * 100)
  const coinCounts: Record<CoinDenomination, number> = {
    PP: convertedCoins.PP,
    GP: Math.floor(remainingCopper / 100),
    SP: Math.floor((remainingCopper % 100) / 10) + convertedCoins.SP,
    CP: (remainingCopper % 10) + convertedCoins.CP,
  }
  const denominations = (['PP', 'GP', 'SP', 'CP'] as const)
    .filter((denomination) => coinCounts[denomination] > 0)
    .map((denomination) => `${formatGold(coinCounts[denomination])} ${denomination}`)

  return denominations.length > 0 ? denominations : ['0 GP']
}

/**
 * Formats schema rarity names for the treasure table.
 * @param rarity Item rarity from the schema.
 * @returns A readable rarity label.
 */
export function formatRarity(rarity: ItemRarity): string {
  if (rarity === 'epic') {
    return 'Very Rare (Epic)'
  }
  return rarity.charAt(0).toUpperCase() + rarity.slice(1)
}

/**
 * Groups clean output objects by their source subcategory.
 * @param objectList Objects selected for the final treasure list.
 * @returns Object groups in a stable category order.
 */
export function groupCleanOutputObjects(
  objectList: CleanOutputObject[],
): { category: string; objects: CleanOutputObject[] }[] {
  const grouped = new Map<string, CleanOutputObject[]>()

  for (const object of objectList) {
    const categoryObjects = grouped.get(object.category) ?? []
    categoryObjects.push(object)
    grouped.set(object.category, categoryObjects)
  }

  return [
    ...objectCategoryOrder
      .filter((category) => grouped.has(category))
      .map((category) => ({
        category,
        objects: grouped.get(category) ?? [],
      })),
    ...[...grouped.entries()]
      .filter(([category]) => !objectCategoryOrder.includes(category))
      .map(([category, objects]) => ({ category, objects })),
  ]
}
