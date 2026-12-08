import { useEffect, useRef, useState, type SubmitEvent } from 'react'

import './App.css'

type LootGroup = 'individual' | 'horde'
type CoinDenomination = 'GP' | 'PP' | 'SP' | 'CP'
type ItemRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'artifact'

const ANY_THEME = 'any'
const objectCategoryLabels: Record<string, string> = {
  'gemstones': 'Gemstones',
  'trade-bars': 'Trade Bars',
  'trade-goods': 'Trade Goods',
  'art-objects': 'Art Objects',
}
const objectCategoryOrder = ['gemstones', 'trade-bars', 'trade-goods', 'art-objects']
const fractionalChallengeRatings = new Map([
  ['1/8', 0.125],
  ['1/4', 0.25],
  ['1/2', 0.5],
])
const conversionDenominations = [
  { denomination: 'PP', copperValue: 1000 },
  { denomination: 'SP', copperValue: 10 },
  { denomination: 'CP', copperValue: 1 },
] as const

interface ItemsSchema {
  items?: {
    properties?: {
      themes?: {
        items?: {
          enum?: unknown
        }
      }
    }
  }
}

interface MagicItem {
  name: string
  description?: string
  rarity: ItemRarity
  category: string
  themes: string[]
  link?: string
}

interface ValuableObject {
  name: string
  description: string
  category: string
  themes: string[]
  value: number
}

interface SelectedObject {
  object: ValuableObject
  count: number
}

interface ObjectReplacement {
  percentage: number
  targetValue: number
  replacedValue: number
  remainingGoldValue: number
  selectedObjects: SelectedObject[]
}

interface CoinConversion {
  percentage: number
  targetValue: number
  convertedValue: number
  remainingGoldValue: number
  coins: Record<'PP' | 'SP' | 'CP', number>
}

interface LootRequest {
  challengeRating: number
  challengeRatingLabel: string
  theme: string
  group: LootGroup
  treasure: IndividualTreasure | HordeTreasure
  objectReplacement: ObjectReplacement | null
  coinConversion: CoinConversion | null
}

interface CleanOutputMagicItem {
  name: string
  rarity: ItemRarity
  count: number
  link?: string
}

interface CleanOutputObject {
  name: string
  category: string
  count: number
  value: string
}

interface CleanTreasureOutput {
  coins: string[]
  magicItems: CleanOutputMagicItem[]
  objects: CleanOutputObject[]
}

interface CopyFeedback {
  id: number
  kind: 'success' | 'error'
  message: string
}

interface CurrencyRoll {
  diceExpression: string
  rolls: number[]
  multiplier: number
  amount: number
  denomination: CoinDenomination
}

interface MagicItemRoll {
  rarityRoll: number
  rarity: ItemRarity
  item: MagicItem | null
}

interface ItemCountResult {
  itemCountExpression: string
  itemCountRoll: number
  itemCount: number
  itemRolls: MagicItemRoll[]
}

interface IndividualTreasure extends CurrencyRoll, ItemCountResult {
  kind: 'individual'
}

interface HordeTreasure extends ItemCountResult {
  kind: 'horde'
  currency: CurrencyRoll
}

interface TreasureRule {
  minCR: number
  maxCR?: number
  diceCount: number
  dieSides: number
  multiplier: number
  denomination: CoinDenomination
}

interface RarityThreshold {
  maxRoll: number
  rarity: ItemRarity
}

interface IndividualTreasureRule extends TreasureRule {
  itemCountDieSides: number
  itemCountModifier: number
}

interface HordeTreasureRule extends TreasureRule {
  itemCountDieSides: number
  itemCountModifier: number
  rarityThresholds: RarityThreshold[]
}

const itemRarities = new Set<ItemRarity>([
  'common',
  'uncommon',
  'rare',
  'epic',
  'legendary',
  'artifact',
])

const individualTreasureRules: IndividualTreasureRule[] = [
  {
    minCR: 0,
    maxCR: 4,
    diceCount: 3,
    dieSides: 6,
    multiplier: 1,
    denomination: 'GP',
    itemCountDieSides: 2,
    itemCountModifier: -1,
  },
  {
    minCR: 5,
    maxCR: 10,
    diceCount: 2,
    dieSides: 8,
    multiplier: 10,
    denomination: 'GP',
    itemCountDieSides: 2,
    itemCountModifier: 0,
  },
  {
    minCR: 11,
    maxCR: 16,
    diceCount: 2,
    dieSides: 10,
    multiplier: 10,
    denomination: 'PP',
    itemCountDieSides: 3,
    itemCountModifier: 0,
  },
  {
    minCR: 17,
    diceCount: 2,
    dieSides: 8,
    multiplier: 100,
    denomination: 'PP',
    itemCountDieSides: 4,
    itemCountModifier: 0,
  },
]

const hordeTreasureRules: HordeTreasureRule[] = [
  {
    minCR: 0,
    maxCR: 4,
    diceCount: 2,
    dieSides: 4,
    multiplier: 100,
    denomination: 'GP',
    itemCountDieSides: 4,
    itemCountModifier: -1,
    rarityThresholds: [
      { maxRoll: 54, rarity: 'common' },
      { maxRoll: 91, rarity: 'uncommon' },
      { maxRoll: 100, rarity: 'rare' },
    ],
  },
  {
    minCR: 5,
    maxCR: 10,
    diceCount: 8,
    dieSides: 10,
    multiplier: 100,
    denomination: 'GP',
    itemCountDieSides: 3,
    itemCountModifier: 0,
    rarityThresholds: [
      { maxRoll: 30, rarity: 'common' },
      { maxRoll: 81, rarity: 'uncommon' },
      { maxRoll: 98, rarity: 'rare' },
      { maxRoll: 100, rarity: 'epic' },
    ],
  },
  {
    minCR: 11,
    maxCR: 16,
    diceCount: 8,
    dieSides: 8,
    multiplier: 1000,
    denomination: 'GP',
    itemCountDieSides: 4,
    itemCountModifier: 0,
    rarityThresholds: [
      { maxRoll: 11, rarity: 'common' },
      { maxRoll: 34, rarity: 'uncommon' },
      { maxRoll: 70, rarity: 'rare' },
      { maxRoll: 93, rarity: 'epic' },
      { maxRoll: 100, rarity: 'legendary' },
    ],
  },
  {
    minCR: 17,
    diceCount: 6,
    dieSides: 10,
    multiplier: 10000,
    denomination: 'GP',
    itemCountDieSides: 6,
    itemCountModifier: 0,
    rarityThresholds: [
      { maxRoll: 20, rarity: 'rare' },
      { maxRoll: 64, rarity: 'epic' },
      { maxRoll: 100, rarity: 'legendary' },
    ],
  },
]

/**
 * Rolls a number of identical dice.
 * @param count Number of dice.
 * @param sides Sides per die.
 * @returns Each die's result.
 */
function rollDice(count: number, sides: number): number[] {
  return Array.from({ length: count }, () => Math.floor(Math.random() * sides) + 1)
}

/**
 * Rolls individual treasure dice for the selected challenge rating.
 * @param challengeRating Creature challenge rating.
 * @returns The individual die results and resulting coin amount.
 * @throws If the challenge rating is outside the configured treasure table.
 */
function rollIndividualTreasure(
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
 * Parses the public magic-item data needed by the generator.
 * @param value Parsed JSON data.
 * @returns Valid magic items with theme and rarity metadata.
 * @throws If any required item field is invalid.
 */
function parseMagicItems(value: unknown): MagicItem[] {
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
function parseValuableObjects(value: unknown): ValuableObject[] {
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
 * Identifies potions that may appear more than once in the same hoard.
 * @param item Item to classify.
 * @returns Whether the item is a consumable.
 */
function isConsumable(item: MagicItem): boolean {
  return item.category === 'potions' || item.category === 'scrolls'
}

/**
 * Replaces part of a GP-equivalent treasure value with themed objects.
 * @param totalGoldValue Total currency value in GP.
 * @param percentage Percentage to target for replacement.
 * @param theme Selected object theme.
 * @param objects Available valuables.
 * @returns Selected objects and the remaining coin value.
 */
function substituteObjects(
  totalGoldValue: number,
  percentage: number,
  theme: string,
  objects: ValuableObject[],
): ObjectReplacement {
  const totalCents = Math.round(totalGoldValue * 100)
  const targetCents = Math.round(totalCents * percentage / 100)
  const candidates = objects
    .filter((object) => theme === ANY_THEME || object.themes.includes(theme))
    .map((object) => ({ object, valueCents: Math.round(object.value * 100) }))
    .filter(({ valueCents }) => valueCents > 0)
  const selectedObjects = new Map<string, SelectedObject>()
  let remainingTargetCents = targetCents

  while (remainingTargetCents > 0) {
    const affordable = candidates.filter(({ valueCents }) => valueCents < remainingTargetCents)

    if (affordable.length === 0) {
      break
    }

    const selected = affordable[Math.floor(Math.random() * affordable.length)]
    const key = `${selected.object.name}:${selected.valueCents}`
    const existing = selectedObjects.get(key)

    if (existing) {
      existing.count += 1
    } else {
      selectedObjects.set(key, { object: selected.object, count: 1 })
    }

    remainingTargetCents -= selected.valueCents
  }

  const replacedCents = targetCents - remainingTargetCents

  return {
    percentage,
    targetValue: targetCents / 100,
    replacedValue: replacedCents / 100,
    remainingGoldValue: (totalCents - replacedCents) / 100,
    selectedObjects: [...selectedObjects.values()],
  }
}

/**
 * Formats a gold value without unnecessary decimal places.
 * @param value Amount in GP.
 * @returns A locale-formatted gold value.
 */
function formatGold(value: number): string {
  return new Intl.NumberFormat(undefined, {
    maximumFractionDigits: 2,
  }).format(value)
}

/**
 * Formats a GP-equivalent value as GP, SP, and CP denominations.
 * @param value Amount in GP.
 * @returns A formatted coin breakdown.
 */
function formatCoinValue(value: number): string {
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
 * Converts a random portion of a GP-equivalent balance into PP, SP, then CP.
 * @param totalGoldValue Total balance in GP.
 * @param percentage Percentage of the balance to target for conversion.
 * @returns Converted coin counts and the value remaining in GP.
 */
function convertRemainingCoins(totalGoldValue: number, percentage: number): CoinConversion {
  const totalCopper = Math.round(totalGoldValue * 100)
  const targetCopper = Math.round(totalCopper * percentage / 100)
  let remainingTargetCopper = targetCopper
  const coins: CoinConversion['coins'] = { PP: 0, SP: 0, CP: 0 }

  for (const { denomination, copperValue } of conversionDenominations) {
    const maximumCoins = Math.floor(remainingTargetCopper / copperValue)
    const coinCount = maximumCoins > 0
      ? Math.floor(Math.random() * maximumCoins) + 1
      : 0

    coins[denomination] = coinCount
    remainingTargetCopper -= coinCount * copperValue
  }

  const convertedCopper = targetCopper - remainingTargetCopper

  return {
    percentage,
    targetValue: targetCopper / 100,
    convertedValue: convertedCopper / 100,
    remainingGoldValue: (totalCopper - convertedCopper) / 100,
    coins,
  }
}

/**
 * Formats a balance remaining in GP together with converted coin counts.
 * @param remainingGoldValue Balance remaining in GP.
 * @param convertedCoins Counts of converted PP, SP, and CP.
 * @returns A formatted purse containing each nonzero denomination.
 */
function formatCoinPurse(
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
function formatCoinDenominations(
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
 * Collects coins, magic items, and objects for the final treasure list.
 * @param request Generated loot request.
 * @returns Structured final treasure details.
 */
function getCleanTreasureOutput(request: LootRequest): CleanTreasureOutput {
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
function buildCleanOutput(request: LootRequest): string {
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

/**
 * Gets the treasure rule that applies to a challenge rating.
 * @param challengeRating Creature challenge rating.
 * @param rules Treasure table to search.
 * @returns The matching treasure rule.
 * @throws If the challenge rating is outside the configured table.
 */
function getTreasureRule<T extends TreasureRule>(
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
 * Parses supported whole-number and fractional challenge ratings.
 * @param input User-entered challenge rating.
 * @returns The numeric challenge rating, or null when the input is unsupported.
 */
function parseChallengeRating(input: string): number | null {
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

/**
 * Rolls a hoard's coins and theme-filtered magic items.
 * @param challengeRating Creature challenge rating.
 * @param theme Selected item theme.
 * @param items Available magic items.
 * @returns The currency roll and each rolled magic-item result.
 */
function rollHordeTreasure(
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

/**
 * Selects magic items using a CR rarity table and the selected theme.
 * @param itemCount Number of items to select.
 * @param rarityThresholds Rarity thresholds for the creature's CR.
 * @param theme Selected item theme, or Any.
 * @param items Available magic items.
 * @returns Each item's rarity roll and selected item, if available.
 */
function rollMagicItems(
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
 * Formats schema rarity names for the treasure table.
 * @param rarity Item rarity from the schema.
 * @returns A readable rarity label.
 */
function formatRarity(rarity: ItemRarity): string {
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
function groupCleanOutputObjects(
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

/**
 * Displays the shared magic-item results for individual or horde treasure.
 * @param props Treasure item rolls and the selected theme.
 * @returns A count summary and the rolled item list.
 */
function MagicItemResults({
  treasure,
  theme,
}: {
  treasure: ItemCountResult
  theme: string
}) {
  return (
    <>
      <div className="hoard-items-heading">
        <span className="eyebrow">MAGIC ITEMS</span>
        <span>
          {treasure.itemCountExpression}: {treasure.itemCountRoll}
          {treasure.itemCountExpression.endsWith('- 1') && ' - 1'}
          {' = '}
          {treasure.itemCount}
        </span>
      </div>
      {treasure.itemCount === 0 ? (
        <p className="no-items-message">No magic items rolled.</p>
      ) : (
        <ul className="hoard-item-list">
          {treasure.itemRolls.map((roll, index) => (
            <li
              className={`hoard-item ${roll.item ? '' : 'is-skipped'}`}
              key={`${roll.rarityRoll}-${index}`}
            >
              <span className="item-rarity">
                d100 {roll.rarityRoll} · {formatRarity(roll.rarity)}
              </span>
              {roll.item ? (
                roll.item.link ? (
                  <a
                    className="item-name"
                    href={roll.item.link}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {roll.item.name}
                  </a>
                ) : (
                  <span className="item-name">{roll.item.name}</span>
                )
              ) : (
                <span className="item-name">
                  No {formatRarity(roll.rarity)}{' '}
                  {theme === ANY_THEME ? '' : `${theme} `}
                  item available; skipped.
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {treasure.itemRolls.some(({ item }) => item === null) && (
        <p className="preview-note">
          Unavailable rarity results were skipped because no matching item was available.
        </p>
      )}
    </>
  )
}

/**
 * Reads the supported theme values from the items JSON schema.
 * @param value Parsed schema data.
 * @returns Theme names defined by the schema.
 * @throws If the schema is missing valid theme options.
 */
function getThemeOptions(value: unknown): string[] {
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
 * Renders the encounter settings form and request preview.
 * @returns The loot configuration interface.
 */
function App() {
  const [themes, setThemes] = useState<string[]>([])
  const [items, setItems] = useState<MagicItem[]>([])
  const [objects, setObjects] = useState<ValuableObject[]>([])
  const [selectedTheme, setSelectedTheme] = useState('')
  const [challengeRating, setChallengeRating] = useState('0')
  const [challengeRatingError, setChallengeRatingError] = useState('')
  const [group, setGroup] = useState<LootGroup>('individual')
  const [request, setRequest] = useState<LootRequest | null>(null)
  const [loadError, setLoadError] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isObjectsLoading, setIsObjectsLoading] = useState(true)
  const [objectsLoadError, setObjectsLoadError] = useState('')
  const [replaceWithObjects, setReplaceWithObjects] = useState(false)
  const [replacementPercentage, setReplacementPercentage] = useState(25)
  const [convertRemainingValue, setConvertRemainingValue] = useState(false)
  const [conversionPercentage, setConversionPercentage] = useState(25)
  const [copyFeedback, setCopyFeedback] = useState<CopyFeedback | null>(null)
  const copyFeedbackId = useRef(0)

  useEffect(() => {
    const controller = new AbortController()

    /**
     * Loads schema-defined themes and magic items for generation.
     */
    async function loadLootData() {
      try {
        const [schemaResponse, itemsResponse] = await Promise.all([
          fetch(`${import.meta.env.BASE_URL}items.schema.json`, { signal: controller.signal }),
          fetch(`${import.meta.env.BASE_URL}items.json`, { signal: controller.signal }),
        ])

        if (!schemaResponse.ok) {
          throw new Error(`Could not load theme options (${schemaResponse.status}).`)
        }

        if (!itemsResponse.ok) {
          throw new Error(`Could not load magic items (${itemsResponse.status}).`)
        }

        const schema: unknown = await schemaResponse.json()
        const itemData: unknown = await itemsResponse.json()
        const themeOptions = getThemeOptions(schema)
        const magicItems = parseMagicItems(itemData)

        if (themeOptions.length === 0) {
          throw new Error('The items schema does not contain any theme options.')
        }

        if (magicItems.length === 0) {
          throw new Error('The magic-item data does not contain any items.')
        }

        setThemes(themeOptions)
        setItems(magicItems)
        setSelectedTheme(themeOptions[0])
      } catch (error) {
        if (!controller.signal.aborted) {
          setLoadError(
            error instanceof Error ? error.message : 'Could not load loot data.',
          )
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      }
    }

    void loadLootData()

    return () => controller.abort()
  }, [])

  useEffect(() => {
    const controller = new AbortController()

    /**
     * Loads and validates the object data used for coin substitution.
     */
    async function loadObjects() {
      try {
        const response = await fetch(
          `${import.meta.env.BASE_URL}objects.json`,
          { signal: controller.signal },
        )

        if (!response.ok) {
          throw new Error(`Could not load objects (${response.status}).`)
        }

        const data: unknown = await response.json()
        const valuableObjects = parseValuableObjects(data)

        if (valuableObjects.length === 0) {
          throw new Error('The objects data does not contain any valuables.')
        }

        setObjects(valuableObjects)
      } catch (error) {
        if (!controller.signal.aborted) {
          setObjectsLoadError(
            error instanceof Error ? error.message : 'Could not load objects.',
          )
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsObjectsLoading(false)
        }
      }
    }

    void loadObjects()

    return () => controller.abort()
  }, [])

  /**
   * Saves the chosen encounter parameters for the settings preview.
   * @param event Submitted form event.
   */
  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const parsedChallengeRating = parseChallengeRating(challengeRating)

    if (
      parsedChallengeRating === null
      || !selectedTheme
      || items.length === 0
      || (replaceWithObjects && objects.length === 0)
    ) {
      if (parsedChallengeRating === null) {
        setChallengeRatingError(
          'Enter a whole number from 0 to 30, or 1/8, 1/4, or 1/2 (0.125, 0.25, 0.5).',
        )
      }

      return
    }

    setChallengeRatingError('')
    const treasure = group === 'individual'
      ? rollIndividualTreasure(parsedChallengeRating, selectedTheme, items)
      : rollHordeTreasure(parsedChallengeRating, selectedTheme, items)
    const totalGoldValue = treasure.kind === 'individual'
      ? treasure.amount * (treasure.denomination === 'PP' ? 10 : 1)
      : treasure.currency.amount
    const objectReplacement = replaceWithObjects
      ? substituteObjects(totalGoldValue, replacementPercentage, selectedTheme, objects)
      : null
    const remainingGoldValue = objectReplacement?.remainingGoldValue ?? totalGoldValue

    setCopyFeedback(null)
    setRequest({
      challengeRating: parsedChallengeRating,
      challengeRatingLabel: challengeRating.trim(),
      theme: selectedTheme,
      group,
      treasure,
      objectReplacement,
      coinConversion: convertRemainingValue
        ? convertRemainingCoins(remainingGoldValue, conversionPercentage)
        : null,
    })
  }

  /**
   * Shows transient feedback after a clipboard operation.
   * @param kind Whether the operation succeeded or failed.
   * @param message Feedback to display in the toast.
   */
  function showCopyFeedback(kind: CopyFeedback['kind'], message: string) {
    copyFeedbackId.current += 1
    setCopyFeedback({ id: copyFeedbackId.current, kind, message })
  }

  /**
   * Copies the generated treasure list and updates accessible feedback.
   * @returns A promise that resolves when copying completes.
   */
  async function handleCopyOutput() {
    if (!request) {
      return
    }

    if (!navigator.clipboard) {
      showCopyFeedback('error', 'Clipboard access is unavailable in this browser.')
      return
    }

    try {
      await navigator.clipboard.writeText(buildCleanOutput(request))
      showCopyFeedback('success', 'Treasure list copied.')
    } catch (error) {
      showCopyFeedback(
        'error',
        error instanceof Error
          ? `Could not copy treasure list: ${error.message}`
          : 'Could not copy treasure list.',
      )
    }
  }

  const cleanOutput = request ? getCleanTreasureOutput(request) : null

  return (
    <main className="app-shell">
      <section className="intro" aria-labelledby="page-title">
        <div className="page-title">
          <img
            className="brand-mark"
            src={`${import.meta.env.BASE_URL}favicon.svg`}
            alt=""
          />
          <h1 id="page-title">THE TREASURE VAULT</h1>
        </div>
        <p className="intro-copy">
          Set the scene. We'll help you find treasure worthy of the tale.
        </p>
      </section>

      <section className="generator" aria-label="Loot generator">
        <form className="controls-card" onSubmit={handleSubmit}>
          <div className="card-heading">
            <span className="step-number">✦</span>
            <div>
              <p className="eyebrow">ADVENTURE AWAITS</p>
              <h2>Build your encounter</h2>
            </div>
          </div>

          <div className="field-row">
            <div className="field-group">
              <label className="field-label" htmlFor="challenge-rating">
                Challenge rating
                <span className="field-hint">CR</span>
              </label>
              <input
                id="challenge-rating"
                className="select-control"
                type="text"
                inputMode="text"
                autoComplete="off"
                placeholder="0-30, 1/8, 1/4, 1/2"
                title="Enter a whole number from 0 to 30, or 1/8, 1/4, 1/2, 0.125, 0.25, or 0.5."
                aria-invalid={Boolean(challengeRatingError)}
                aria-describedby={challengeRatingError ? 'challenge-rating-error' : undefined}
                value={challengeRating}
                onChange={(event) => {
                  const value = event.target.value
                  setChallengeRating(value)

                  if (parseChallengeRating(value) !== null) {
                    setChallengeRatingError('')
                  }
                }}
              />
              {challengeRatingError && (
                <p id="challenge-rating-error" className="error-message" role="alert">
                  {challengeRatingError}
                </p>
              )}
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="theme">
                Treasure theme
              </label>
              <select
                id="theme"
                className="select-control"
                value={selectedTheme}
                onChange={(event) => setSelectedTheme(event.target.value)}
                disabled={isLoading || themes.length === 0 || Boolean(loadError)}
                required
              >
                <option value={ANY_THEME}>Any</option>
                {themes.map((theme) => (
                  <option key={theme} value={theme}>
                    {theme.charAt(0).toUpperCase() + theme.slice(1)}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {loadError && <p className="error-message" role="alert">{loadError}</p>}

          <fieldset className="group-options">
            <legend className="field-label">Loot for</legend>
            <div className="radio-options">
              <label className={`radio-card ${group === 'individual' ? 'is-selected' : ''}`}>
                <input
                  type="radio"
                  name="loot-group"
                  value="individual"
                  checked={group === 'individual'}
                  onChange={() => setGroup('individual')}
                />
                <span className="radio-icon" aria-hidden="true">♙</span>
                <span>
                  <strong>Individual</strong>
                </span>
              </label>
              <label className={`radio-card ${group === 'horde' ? 'is-selected' : ''}`}>
                <input
                  type="radio"
                  name="loot-group"
                  value="horde"
                  checked={group === 'horde'}
                  onChange={() => setGroup('horde')}
                />
                <span className="radio-icon" aria-hidden="true">♟</span>
                <span>
                  <strong>Horde</strong>
                </span>
              </label>
            </div>
            <p className="loot-type-subtext">
              {group === 'individual'
                ? 'Loot for a single creature or a small group.'
                : 'Accumulated wealth from a large group or a powerful creature that hoards valuables.'}
            </p>
          </fieldset>

          <div className="object-substitution">
            <label className="object-checkbox">
              <input
                type="checkbox"
                checked={replaceWithObjects}
                disabled={isObjectsLoading || Boolean(objectsLoadError)}
                onChange={(event) => setReplaceWithObjects(event.target.checked)}
              />
              <span>Replace part of the coin value with themed objects</span>
            </label>
            <p className="object-substitution-hint">
              Selected objects will match {selectedTheme === ANY_THEME ? 'any theme' : 'the treasure theme'}.
            </p>
            <label className="object-slider-label" htmlFor="replacement-percentage">
              <span>Value to replace</span>
              <strong>{replacementPercentage}%</strong>
            </label>
            <input
              id="replacement-percentage"
              className="percentage-slider"
              type="range"
              min="0"
              max="100"
              step="1"
              value={replacementPercentage}
              disabled={!replaceWithObjects || isObjectsLoading || Boolean(objectsLoadError)}
              onChange={(event) => setReplacementPercentage(Number(event.target.value))}
            />
            <div className="slider-endpoints" aria-hidden="true">
              <span>0%</span>
              <span>100%</span>
            </div>
            {objectsLoadError && (
              <p className="error-message" role="alert">{objectsLoadError}</p>
            )}
          </div>

          <div className="object-substitution">
            <label className="object-checkbox">
              <input
                type="checkbox"
                checked={convertRemainingValue}
                onChange={(event) => setConvertRemainingValue(event.target.checked)}
              />
              <span>Convert remaining GP to other denominations</span>
            </label>
            <p className="object-substitution-hint">
              Randomly converts up to this value, starting with PP, then SP, then CP.
            </p>
            <label className="object-slider-label" htmlFor="coin-conversion-percentage">
              <span>Maximum value to convert</span>
              <strong>{conversionPercentage}%</strong>
            </label>
            <input
              id="coin-conversion-percentage"
              className="percentage-slider"
              type="range"
              min="0"
              max="100"
              step="1"
              value={conversionPercentage}
              disabled={!convertRemainingValue}
              onChange={(event) => setConversionPercentage(Number(event.target.value))}
            />
            <div className="slider-endpoints" aria-hidden="true">
              <span>0%</span>
              <span>100%</span>
            </div>
          </div>

          <button
            className="generate-button"
            type="submit"
            disabled={
              isLoading
              || themes.length === 0
              || items.length === 0
              || Boolean(loadError)
              || (replaceWithObjects && (isObjectsLoading || objects.length === 0))
            }
          >
            <span>Generate treasure</span>
            <span aria-hidden="true">↗</span>
          </button>
        </form>

        <aside className="preview-card" aria-live="polite">
          <div className="preview-topline">
            <span className="preview-icon" aria-hidden="true">✧</span>
            <span className="eyebrow">YOUR LOOT</span>
          </div>
          {request ? (
            <div className="request-summary">
              <p className="eyebrow">{request.group === 'individual' ? 'INDIVIDUAL TREASURE' : 'TREASURE HOARD'}</p>
              <h2>
                {request.coinConversion
                  ? formatCoinPurse(
                    request.coinConversion.remainingGoldValue,
                    request.coinConversion.coins,
                  )
                  : request.objectReplacement
                  ? formatCoinValue(request.objectReplacement.remainingGoldValue)
                  : request.treasure.kind === 'individual'
                    ? `${formatGold(request.treasure.amount)} ${request.treasure.denomination}`
                    : `${formatGold(request.treasure.currency.amount)} ${request.treasure.currency.denomination}`}
              </h2>
              <p>
                <strong>CR {request.challengeRatingLabel}</strong>
                <span className="summary-divider">·</span>
                <strong>{request.theme === ANY_THEME ? 'Any' : request.theme}</strong>
                <span className="summary-divider">·</span>
                <strong>{request.group}</strong>
              </p>
              {request.treasure.kind === 'individual' ? (
                <div className="treasure-roll">
                  <span>
                    <span className="dice-expression">{request.treasure.diceExpression}</span>
                    <span className="dice-outcome">
                      ({request.treasure.rolls.join(' + ')})
                      {request.treasure.multiplier > 1 && ` × ${request.treasure.multiplier}`}
                    </span>
                  </span>
                  <strong>
                    {request.treasure.amount} {request.treasure.denomination}
                  </strong>
                </div>
              ) : (
                <div className="hoard-details">
                  <div className="treasure-roll">
                    <span>
                      <span className="dice-expression">{request.treasure.currency.diceExpression}</span>
                      <span className="dice-outcome">
                        ({request.treasure.currency.rolls.join(' + ')})
                        {' × '}
                        {request.treasure.currency.multiplier}
                      </span>
                    </span>
                    <strong>
                      {new Intl.NumberFormat().format(request.treasure.currency.amount)} GP
                    </strong>
                  </div>
                </div>
              )}
              <MagicItemResults treasure={request.treasure} theme={request.theme} />
              {request.objectReplacement && (
                <div className="object-replacement-result">
                  <p className="object-replacement-result-heading">
                    OBJECTS REPLACE {request.objectReplacement.percentage}% ·
                    {' '}{formatCoinValue(request.objectReplacement.targetValue)} TARGET
                  </p>
                  <p className="object-replacement-total">
                    <span>Objects selected</span>
                    <strong>{formatCoinValue(request.objectReplacement.replacedValue)}</strong>
                  </p>
                  <p className="object-replacement-total">
                    <span>{request.coinConversion ? 'Coins before conversion' : 'Coins remaining'}</span>
                    <strong>{formatCoinValue(request.objectReplacement.remainingGoldValue)}</strong>
                  </p>
                  {request.objectReplacement.selectedObjects.length > 0 ? (
                    <ul className="selected-object-list">
                      {request.objectReplacement.selectedObjects.map(({ object, count }) => (
                        <li key={`${object.name}-${object.value}`}>
                          <span>
                            {count > 1 && <strong>{count} × </strong>}
                            {object.name}
                          </span>
                          <span>{formatCoinValue(object.value * count)}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="no-items-message">
                      {request.objectReplacement.targetValue === 0
                        ? 'Replacement is set to 0%; all value remains in coins.'
                        : 'No objects fit the replacement target; all value remains in coins.'}
                    </p>
                  )}
                  {request.objectReplacement.replacedValue < request.objectReplacement.targetValue && (
                    <p className="object-replacement-note">
                      The unfilled target value remains in coins.
                    </p>
                  )}
                  <p className="object-replacement-note">
                    Object values use GP; PP is converted at 1 PP = 10 GP.
                  </p>
                </div>
              )}
              {request.coinConversion && (
                <div className="object-replacement-result">
                  <p className="object-replacement-result-heading">
                    CONVERSION LIMIT {request.coinConversion.percentage}% ·
                    {' '}{formatCoinValue(request.coinConversion.targetValue)} TARGET
                  </p>
                  <p className="object-replacement-total">
                    <span>Converted value</span>
                    <strong>{formatCoinValue(request.coinConversion.convertedValue)}</strong>
                  </p>
                  <p className="object-replacement-total">
                    <span>Converted coins</span>
                    <strong>{formatCoinPurse(0, request.coinConversion.coins)}</strong>
                  </p>
                  <p className="object-replacement-total">
                    <span>Unconverted value</span>
                    <strong>{formatCoinValue(request.coinConversion.remainingGoldValue)}</strong>
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="empty-preview">
              <span className="sparkle sparkle-one" aria-hidden="true">✦</span>
              <span className="sparkle sparkle-two" aria-hidden="true">✧</span>
              <p className="eyebrow">A FRESH START</p>
              <h2>Your adventure<br />begins here.</h2>
              <p>Choose your encounter details to see your loot results.</p>
            </div>
          )}
          <div className="preview-footer">
          </div>
        </aside>

        <section className="final-output-card" aria-labelledby="final-output-title">
          <div className="final-output-header">
            <div>
              <p className="eyebrow">READY TO USE</p>
              <h2 id="final-output-title">Final treasure list</h2>
            </div>
            <button
              className="final-output-copy"
              type="button"
              aria-label="Copy treasure list"
              title="Copy list"
              disabled={!request}
              onClick={() => void handleCopyOutput()}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="8" y="8" width="12" height="12" rx="2" />
                <path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" />
              </svg>
            </button>
          </div>
          {cleanOutput ? (
            <div className="final-output-text">
              <section className="final-output-group" aria-labelledby="final-coins-title">
                <h3 id="final-coins-title">Coins</h3>
                <ul>
                  {cleanOutput.coins.map((coin) => (
                    <li key={coin}>{coin}</li>
                  ))}
                </ul>
              </section>
              <section className="final-output-group" aria-labelledby="final-items-title">
                <h3 id="final-items-title">Magic items</h3>
                {cleanOutput.magicItems.length > 0 ? (
                  <ul>
                    {cleanOutput.magicItems.map(({ name, rarity, count, link }) => (
                      <li key={`${name}:${rarity}:${link ?? ''}`}>
                        {count > 1 && <>{count} × </>}
                        {link ? (
                          <a href={link} target="_blank" rel="noreferrer">{name}</a>
                        ) : (
                          name
                        )}
                        {' '}({formatRarity(rarity)})
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>None</p>
                )}
              </section>
              {cleanOutput.objects.length > 0 ? (
                groupCleanOutputObjects(cleanOutput.objects).map(({ category, objects }) => (
                  <section
                    className="final-output-group"
                    aria-labelledby={`final-${category}-title`}
                    key={category}
                  >
                    <h3 id={`final-${category}-title`}>
                      {objectCategoryLabels[category] ?? category}
                    </h3>
                    <ul>
                      {objects.map(({ name, count, value }) => (
                        <li key={`${name}:${count}:${value}`}>
                          {count > 1 && <>{count} × </>}
                          {name} ({value})
                        </li>
                      ))}
                    </ul>
                  </section>
                ))
              ) : (
                <section className="final-output-group" aria-labelledby="final-objects-title">
                  <h3 id="final-objects-title">Objects</h3>
                  <p>None</p>
                </section>
              )}
            </div>
          ) : (
            <p className="final-output-empty">
              Generate treasure to see a clean, copyable list of coins, magic items, and objects.
            </p>
          )}
        </section>
      </section>

      {copyFeedback && (
        <div
          key={copyFeedback.id}
          className={`copy-toast is-${copyFeedback.kind}`}
          role={copyFeedback.kind === 'error' ? 'alert' : 'status'}
          aria-live={copyFeedback.kind === 'error' ? 'assertive' : 'polite'}
          onAnimationEnd={() => {
            setCopyFeedback((current) =>
              current?.id === copyFeedback.id ? null : current,
            )
          }}
        >
          {copyFeedback.message}
        </div>
      )}

      <footer className="page-footer">
        <span>MADE FOR THE STORIES YOU TELL</span>
        <span>ROLL WITH IT <span aria-hidden="true">✦</span></span>
      </footer>
    </main>
  )
}

export default App
