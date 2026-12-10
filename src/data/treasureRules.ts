/**
 * Challenge-rating tables for individual and horde treasure.
 */

import type { HordeTreasureRule, IndividualTreasureRule } from '../types'

/** Coin and magic-item rules for individual treasure, by CR band. */
export const individualTreasureRules: IndividualTreasureRule[] = [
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

/** Coin, item-count, and rarity rules for horde treasure, by CR band. */
export const hordeTreasureRules: HordeTreasureRule[] = [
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
