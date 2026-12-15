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
import { getSpellScrollLevel } from './treasureRoller'
import type { CleanOutputMagicItem, CleanTreasureOutput, LootRequest } from '../types'

/**
 * Collects coins, magic items, and objects for the final treasure list.
 *
 * Magic-item `description` is the visible spell-scroll note and is part of the
 * grouping key. Magic-item `tooltip` is hover-only UI text and is excluded from
 * grouping/copy output: spell scrolls use the assigned spell's description only
 * (never the scroll item's own description), while other magic items use their
 * own data description.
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

  for (const { item, rarity, spell } of request.treasure.itemRolls) {
    if (!item) {
      continue
    }

    const description = spell ? `Contains the spell ${spell.name}` : undefined
    const isSpellScroll = getSpellScrollLevel(item.name) !== null
    const tooltip = isSpellScroll ? spell?.description : item.description
    const key = `${item.name}:${rarity}:${item.link ?? ''}:${description ?? ''}`
    const existing = magicItemCounts.get(key)

    if (existing) {
      existing.count += 1
    } else {
      magicItemCounts.set(key, {
        name: item.name,
        rarity,
        count: 1,
        ...(item.link ? { link: item.link } : {}),
        ...(description ? { description } : {}),
        ...(tooltip ? { tooltip } : {}),
      })
    }
  }

  const objects = request.objectReplacement?.selectedObjects.map(({ object, count }) => ({
    name: object.name,
    category: object.category,
    count,
    value: formatCoinValue(object.value * count),
    ...(object.description ? { tooltip: object.description } : {}),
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
    ({ name, rarity, count, link, description }) => {
      const itemName = link ? `[${name}](${link})` : name
      const suffix = description ? `: ${description}` : ''
      return `- ${count > 1 ? `${count} × ` : ''}${itemName} (${formatRarity(rarity)})${suffix}`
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
