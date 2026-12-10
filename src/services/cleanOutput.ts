/**
 * Builds the clean, copyable treasure list shown in the final-output card.
 */

import { objectCategoryLabels } from '../constants'
import {
  formatCoinDenominations,
  formatCoinValue,
  formatGold,
  formatRarity,
  groupCleanOutputObjects,
} from './lootFormatter'
import type { CleanOutputMagicItem, CleanTreasureOutput, LootRequest } from '../types'

/**
 * Collects coins, magic items, and objects for the final treasure list.
 * @param request Generated loot request.
 * @returns Structured final treasure details.
 */
export function getCleanTreasureOutput(request: LootRequest): CleanTreasureOutput {
  const coins = request.coinConversion
    ? formatCoinDenominations(
      request.coinConversion.remainingGoldValue,
      request.coinConversion.coins,
    )
    : request.objectReplacement
      ? [formatCoinValue(request.objectReplacement.remainingGoldValue)]
      : request.treasure.kind === 'individual'
        ? [`${formatGold(request.treasure.amount)} ${request.treasure.denomination}`]
        : [`${formatGold(request.treasure.currency.amount)} GP`]
  const magicItemCounts = new Map<string, CleanOutputMagicItem>()

  for (const { item, rarity } of request.treasure.itemRolls) {
    if (!item) {
      continue
    }

    const key = `${item.name}:${rarity}:${item.link ?? ''}`
    const existing = magicItemCounts.get(key)

    if (existing) {
      existing.count += 1
    } else {
      magicItemCounts.set(key, {
        name: item.name,
        rarity,
        count: 1,
        ...(item.link ? { link: item.link } : {}),
      })
    }
  }

  const objects = request.objectReplacement?.selectedObjects.map(({ object, count }) => ({
    name: object.name,
    category: object.category,
    count,
    value: formatCoinValue(object.value * count),
  })) ?? []

  return {
    coins,
    magicItems: [...magicItemCounts.values()],
    objects,
  }
}

/**
 * Builds a concise, copyable text version of the final treasure list.
 * @param request Generated loot request.
 * @returns Plain text with Markdown links for linked magic items.
 */
export function buildCleanOutput(request: LootRequest): string {
  const output = getCleanTreasureOutput(request)
  const magicItems = output.magicItems.map(
    ({ name, rarity, count, link }) => {
      const itemName = link ? `[${name}](${link})` : name
      return `- ${count > 1 ? `${count} × ` : ''}${itemName} (${formatRarity(rarity)})`
    },
  )
  const objectGroups = groupCleanOutputObjects(output.objects)

  return [
    'Coins',
    ...output.coins.map((coin) => `- ${coin}`),
    '',
    'Magic Items',
    ...(magicItems.length > 0 ? magicItems : ['- None']),
    ...(objectGroups.length > 0
      ? objectGroups.flatMap(({ category, objects }) => [
        '',
        objectCategoryLabels[category] ?? category,
        ...objects.map(
          ({ name, count, value }) =>
            `- ${count > 1 ? `${count} × ` : ''}${name} (${value})`,
        ),
      ])
      : ['', 'Objects', '- None']),
  ].join('\n')
}
