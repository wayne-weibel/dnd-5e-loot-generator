/**
 * Dice rolls that turn a challenge rating and theme into treasure.
 */

import { ANY_THEME } from '../constants'
import { hordeTreasureRules, individualTreasureRules } from '../data/treasureRules'
import type {
  HordeTreasure,
  IndividualTreasure,
  MagicItem,
  MagicItemRoll,
  RarityThreshold,
  TreasureRule,
} from '../types'

/**
 * Rolls a number of identical dice.
 * @param count Number of dice.
 * @param sides Sides per die.
 * @returns Each die's result.
 */
export function rollDice(count: number, sides: number): number[] {
  return Array.from({ length: count }, () => Math.floor(Math.random() * sides) + 1)
}

/**
 * Gets the treasure rule that applies to a challenge rating.
 * @param challengeRating Creature challenge rating.
 * @param rules Treasure table to search.
 * @returns The matching treasure rule.
 * @throws If the challenge rating is outside the configured table.
 */
export function getTreasureRule<T extends TreasureRule>(
  challengeRating: number,
  rules: T[],
): T {
  const rule = rules.find(
    ({ minCR, maxCR }) =>
      challengeRating >= minCR && (maxCR === undefined || challengeRating <= maxCR),
  )

  if (!rule) {
    throw new RangeError(`No treasure rule for CR ${challengeRating}.`)
  }

  return rule
}

/**
 * Identifies potions that may appear more than once in the same hoard.
 * @param item Item to classify.
 * @returns Whether the item is a consumable.
 */
export function isConsumable(item: MagicItem): boolean {
  return item.category === 'potions' || item.category === 'scrolls'
}

/**
 * Selects magic items using a CR rarity table and the selected theme.
 * @param itemCount Number of items to select.
 * @param rarityThresholds Rarity thresholds for the creature's CR.
 * @param theme Selected item theme, or Any.
 * @param items Available magic items.
 * @returns Each item's rarity roll and selected item, if available.
 */
export function rollMagicItems(
  itemCount: number,
  rarityThresholds: RarityThreshold[],
  theme: string,
  items: MagicItem[],
): MagicItemRoll[] {
  const selectedUniqueItems = new Set<string>()
  return Array.from({ length: itemCount }, () => {
    const rarityRoll = Math.floor(Math.random() * 100) + 1
    const rarity = rarityThresholds.find(({ maxRoll }) => rarityRoll <= maxRoll)?.rarity

    if (!rarity) {
      throw new Error(`No magic-item rarity is configured for d100 roll ${rarityRoll}.`)
    }

    const candidates = items.filter(
      (item) =>
        item.rarity === rarity
        && (theme === ANY_THEME || item.themes.includes(theme))
        && (isConsumable(item) || !selectedUniqueItems.has(item.name)),
    )

    if (candidates.length === 0) {
      return { rarityRoll, rarity, item: null }
    }

    const selectedItem = candidates[Math.floor(Math.random() * candidates.length)]

    if (!isConsumable(selectedItem)) {
      selectedUniqueItems.add(selectedItem.name)
    }

    return { rarityRoll, rarity, item: selectedItem }
  })
}

/**
 * Rolls individual treasure dice for the selected challenge rating.
 * @param challengeRating Creature challenge rating.
 * @param theme Selected item theme.
 * @param items Available magic items.
 * @returns The individual die results and resulting coin amount.
 * @throws If the challenge rating is outside the configured treasure table.
 */
export function rollIndividualTreasure(
  challengeRating: number,
  theme: string,
  items: MagicItem[],
): IndividualTreasure {
  const rule = getTreasureRule(challengeRating, individualTreasureRules)
  const rarityRule = getTreasureRule(challengeRating, hordeTreasureRules)
  const rolls = rollDice(rule.diceCount, rule.dieSides)
  const itemCountRoll = Math.floor(Math.random() * rule.itemCountDieSides) + 1
  const itemCount = itemCountRoll + rule.itemCountModifier

  return {
    kind: 'individual',
    diceExpression: `${rule.diceCount}d${rule.dieSides}${rule.multiplier > 1 ? ` × ${rule.multiplier}` : ''}`,
    rolls,
    multiplier: rule.multiplier,
    amount: rolls.reduce((total, roll) => total + roll, 0) * rule.multiplier,
    denomination: rule.denomination,
    itemCountExpression: rule.itemCountModifier
      ? `1d${rule.itemCountDieSides} - 1`
      : `1d${rule.itemCountDieSides}`,
    itemCountRoll,
    itemCount,
    itemRolls: rollMagicItems(itemCount, rarityRule.rarityThresholds, theme, items),
  }
}

/**
 * Rolls a hoard's coins and theme-filtered magic items.
 * @param challengeRating Creature challenge rating.
 * @param theme Selected item theme.
 * @param items Available magic items.
 * @returns The currency roll and each rolled magic-item result.
 */
export function rollHordeTreasure(
  challengeRating: number,
  theme: string,
  items: MagicItem[],
): HordeTreasure {
  const rule = getTreasureRule(challengeRating, hordeTreasureRules)
  const currencyRolls = rollDice(rule.diceCount, rule.dieSides)
  const itemCountRoll = Math.floor(Math.random() * rule.itemCountDieSides) + 1
  const itemCount = itemCountRoll + rule.itemCountModifier
  const itemRolls = rollMagicItems(itemCount, rule.rarityThresholds, theme, items)

  return {
    kind: 'horde',
    currency: {
      diceExpression: `${rule.diceCount}d${rule.dieSides} × ${rule.multiplier}`,
      rolls: currencyRolls,
      multiplier: rule.multiplier,
      amount: currencyRolls.reduce((total, roll) => total + roll, 0) * rule.multiplier,
      denomination: rule.denomination,
    },
    itemCountExpression: rule.itemCountModifier
      ? `${rule.itemCountDieSides === 3 ? '1d3' : `1d${rule.itemCountDieSides}`} - 1`
      : `1d${rule.itemCountDieSides}`,
    itemCountRoll,
    itemCount,
    itemRolls,
  }
}
