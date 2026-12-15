/**
 * Shared domain and view-model types for the treasure generator.
 *
 * Keeping these in one module lets services, hooks, and components agree on
 * the same shapes without importing one another.
 */

export type LootGroup = 'individual' | 'horde'
export type CoinDenomination = 'GP' | 'PP' | 'SP' | 'CP'
export type ItemRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'artifact'

export interface ItemsSchema {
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

export interface MagicItem {
  name: string
  description?: string
  rarity: ItemRarity
  category: string
  themes: string[]
  link?: string
}

/** The spell assigned to a spell scroll when it is rolled. */
export interface Spell {
  name: string
  level: number
  description?: string
}

export interface ValuableObject {
  name: string
  description: string
  category: string
  themes: string[]
  value: number
}

export interface SelectedObject {
  object: ValuableObject
  count: number
}

export interface ObjectReplacement {
  percentage: number
  targetValue: number
  replacedValue: number
  remainingGoldValue: number
  selectedObjects: SelectedObject[]
}

export interface CoinConversion {
  percentage: number
  targetValue: number
  convertedValue: number
  remainingGoldValue: number
  coins: Record<'PP' | 'SP' | 'CP', number>
}

export interface LootRequest {
  challengeRating: number
  challengeRatingLabel: string
  theme: string
  group: LootGroup
  treasure: IndividualTreasure | HordeTreasure
  objectReplacement: ObjectReplacement | null
  coinConversion: CoinConversion | null
}

/**
 * A magic-item row in the final copyable output.
 *
 * `description` is the visible spell-scroll note (for example, the spell name)
 * and is included in plain-text copy output. `tooltip` is hover-only UI text:
 * for spell scrolls this is the assigned spell's description, and for other
 * magic items this is the source item's data description.
 */
export interface CleanOutputMagicItem {
  name: string
  rarity: ItemRarity
  count: number
  link?: string
  description?: string
  tooltip?: string
}

/**
 * An object row in the final copyable output.
 *
 * `tooltip` carries the source object's data description for UI hover text and
 * is intentionally excluded from plain-text copy output.
 */
export interface CleanOutputObject {
  name: string
  category: string
  count: number
  value: string
  tooltip?: string
}

export interface CleanTreasureOutput {
  coins: string[]
  magicItems: CleanOutputMagicItem[]
  objects: CleanOutputObject[]
}

export interface CopyFeedback {
  id: number
  kind: 'success' | 'error'
  message: string
}

export interface CurrencyRoll {
  diceExpression: string
  rolls: number[]
  multiplier: number
  amount: number
  denomination: CoinDenomination
}

export interface MagicItemRoll {
  rarityRoll: number
  rarity: ItemRarity
  item: MagicItem | null
  spell?: Spell
}

export interface ItemCountResult {
  itemCountExpression: string
  itemCountRoll: number
  itemCount: number
  itemRolls: MagicItemRoll[]
}

export interface IndividualTreasure extends CurrencyRoll, ItemCountResult {
  kind: 'individual'
}

export interface HordeTreasure extends ItemCountResult {
  kind: 'horde'
  currency: CurrencyRoll
}

export interface TreasureRule {
  minCR: number
  maxCR?: number
  diceCount: number
  dieSides: number
  multiplier: number
  denomination: CoinDenomination
}

export interface RarityThreshold {
  maxRoll: number
  rarity: ItemRarity
}

export interface IndividualTreasureRule extends TreasureRule {
  itemCountDieSides: number
  itemCountModifier: number
}

export interface HordeTreasureRule extends TreasureRule {
  itemCountDieSides: number
  itemCountModifier: number
  rarityThresholds: RarityThreshold[]
}
