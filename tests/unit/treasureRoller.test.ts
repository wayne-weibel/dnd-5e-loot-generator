import { afterEach, describe, expect, it, vi } from 'vitest'
import { ANY_THEME } from '../../src/constants'
import { hordeTreasureRules, individualTreasureRules } from '../../src/data/treasureRules'
import {
  getSpellScrollLevel,
  getTreasureRule,
  isConsumable,
  rollDice,
  rollHordeTreasure,
  rollIndividualTreasure,
  rollMagicItems,
} from '../../src/services/treasureRoller'
import type { MagicItem, RarityThreshold } from '../../src/types'
import { mockRandom, mockRandomSequence } from './randomMock'

/**
 * Builds a magic item for rarity and theme selection tests.
 * @param overrides Fields to replace on the default item.
 * @returns A complete magic item.
 */
function makeItem(overrides: Partial<MagicItem> = {}): MagicItem {
  return {
    name: 'Common Charm',
    rarity: 'common',
    category: 'wondrous-items',
    themes: ['arcana'],
    ...overrides,
  }
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('rollDice', () => {
  it('rolls the requested number of dice within range at the low end', () => {
    mockRandom(0)

    expect(rollDice(5, 6)).toEqual([1, 1, 1, 1, 1])
  })

  it('returns the highest face near the top of the random range', () => {
    mockRandom(0.9999)

    expect(rollDice(3, 20)).toEqual([20, 20, 20])
  })

  it('returns no results when no dice are rolled', () => {
    mockRandomSequence([])

    expect(rollDice(0, 8)).toEqual([])
  })
})

describe('getTreasureRule', () => {
  it.each([
    [0, 0],
    [4, 0],
    [5, 5],
    [10, 5],
    [11, 11],
    [16, 11],
    [17, 17],
    [30, 17],
  ])('selects the CR %s band that starts at %s for individual treasure', (challengeRating, minCR) => {
    expect(getTreasureRule(challengeRating, individualTreasureRules).minCR).toBe(minCR)
  })

  it.each([
    [0, 0],
    [5, 5],
    [11, 11],
    [17, 17],
  ])('selects the CR %s band that starts at %s for horde treasure', (challengeRating, minCR) => {
    expect(getTreasureRule(challengeRating, hordeTreasureRules).minCR).toBe(minCR)
  })

  it('throws a RangeError below the configured table', () => {
    expect(() => getTreasureRule(-1, individualTreasureRules)).toThrow(RangeError)
    expect(() => getTreasureRule(-0.5, individualTreasureRules)).toThrow(RangeError)
    expect(() => getTreasureRule(-1, hordeTreasureRules)).toThrow(RangeError)
  })
})

describe('isConsumable', () => {
  it('treats potions and scrolls as consumable', () => {
    expect(isConsumable(makeItem({ category: 'potions' }))).toBe(true)
    expect(isConsumable(makeItem({ category: 'scrolls' }))).toBe(true)
  })

  it('treats other categories as reusable', () => {
    expect(isConsumable(makeItem({ category: 'armor' }))).toBe(false)
    expect(isConsumable(makeItem({ category: 'rings' }))).toBe(false)
  })
})

describe('getSpellScrollLevel', () => {
  it.each([
    ['Spell Scroll (Cantrip)', 0],
    ['Spell Scroll (Level 1)', 1],
    ['Spell Scroll (Level 9)', 9],
  ])('reads %s as spell level %s', (name, level) => {
    expect(getSpellScrollLevel(name)).toBe(level)
  })

  it.each([
    'Potion of Healing',
    'Scroll of Protection',
    'Spell Scroll',
    'Spell Scroll (Level 10)',
  ])('returns null for %s', (name) => {
    expect(getSpellScrollLevel(name)).toBeNull()
  })
})

describe('rollMagicItems', () => {
  const lowCrThresholds = hordeTreasureRules[0].rarityThresholds

  it('maps each d100 roll to the first rarity threshold it falls under', () => {
    const items = [
      makeItem({ name: 'Common Charm', rarity: 'common' }),
      makeItem({ name: 'Uncommon Ring', rarity: 'uncommon', category: 'rings' }),
      makeItem({ name: 'Rare Staff', rarity: 'rare', category: 'staffs' }),
    ]
    mockRandomSequence([0, 0, 0.54, 0, 0.99, 0])

    const rolls = rollMagicItems(3, lowCrThresholds, ANY_THEME, items)

    expect(rolls.map(({ rarityRoll, rarity }) => ({ rarityRoll, rarity }))).toEqual([
      { rarityRoll: 1, rarity: 'common' },
      { rarityRoll: 55, rarity: 'uncommon' },
      { rarityRoll: 100, rarity: 'rare' },
    ])
    expect(rolls.map(({ item }) => item?.name)).toEqual([
      'Common Charm',
      'Uncommon Ring',
      'Rare Staff',
    ])
  })

  it('only offers items that carry the selected theme', () => {
    const thresholds: RarityThreshold[] = [{ maxRoll: 100, rarity: 'common' }]
    const items = [
      makeItem({ name: 'Arcane Focus', themes: ['arcana'] }),
      makeItem({ name: 'Relic Blade', themes: ['relics'] }),
    ]
    mockRandomSequence([0, 0])

    expect(rollMagicItems(1, thresholds, 'relics', items)[0].item?.name).toBe('Relic Blade')
  })

  it('offers every item when the theme is Any', () => {
    const thresholds: RarityThreshold[] = [{ maxRoll: 100, rarity: 'common' }]
    const items = [
      makeItem({ name: 'Arcane Focus', themes: ['arcana'] }),
      makeItem({ name: 'Relic Blade', themes: ['relics'] }),
    ]
    mockRandomSequence([0, 0.99])

    expect(rollMagicItems(1, thresholds, ANY_THEME, items)[0].item?.name).toBe('Relic Blade')
  })

  it('never repeats a non-consumable item in the same roll', () => {
    const thresholds: RarityThreshold[] = [{ maxRoll: 100, rarity: 'common' }]
    const items = [makeItem({ name: 'Shield of Faith', category: 'armor', themes: [] })]
    mockRandomSequence([0, 0, 0])

    const rolls = rollMagicItems(2, thresholds, ANY_THEME, items)

    expect(rolls[0].item?.name).toBe('Shield of Faith')
    expect(rolls[1]).toEqual({ rarityRoll: 1, rarity: 'common', item: null })
  })

  it('lets consumables repeat in the same roll', () => {
    const thresholds: RarityThreshold[] = [{ maxRoll: 100, rarity: 'common' }]
    const items = [makeItem({ name: 'Potion of Healing', category: 'potions', themes: [] })]
    mockRandomSequence([0, 0, 0, 0])

    const rolls = rollMagicItems(2, thresholds, ANY_THEME, items)

    expect(rolls.map(({ item }) => item?.name)).toEqual(['Potion of Healing', 'Potion of Healing'])
  })

  it('assigns a random spell of the scroll level to a spell scroll', () => {
    const thresholds: RarityThreshold[] = [{ maxRoll: 100, rarity: 'common' }]
    const items = [
      makeItem({ name: 'Spell Scroll (Level 1)', category: 'scrolls', themes: [] }),
    ]
    const spells = [
      { name: 'Alarm', level: 1, description: 'You set an alarm against unwanted intrusion.' },
      { name: 'Burning Hands', level: 1, description: 'A thin sheet of flames shoots forth from you.' },
      { name: 'Fireball', level: 3, description: 'A bright streak flashes from your finger.' },
    ]
    mockRandomSequence([0, 0, 0.9])

    const [roll] = rollMagicItems(1, thresholds, ANY_THEME, items, spells)

    expect(roll.spell).toEqual({
      name: 'Burning Hands',
      level: 1,
      description: 'A thin sheet of flames shoots forth from you.',
    })
  })

  it('assigns a cantrip to a cantrip scroll', () => {
    const thresholds: RarityThreshold[] = [{ maxRoll: 100, rarity: 'common' }]
    const items = [
      makeItem({ name: 'Spell Scroll (Cantrip)', category: 'scrolls', themes: [] }),
    ]
    const spells = [
      { name: 'Acid Splash', level: 0 },
      { name: 'Fireball', level: 3 },
    ]
    mockRandomSequence([0, 0, 0.9])

    const [roll] = rollMagicItems(1, thresholds, ANY_THEME, items, spells)

    expect(roll.spell).toEqual({ name: 'Acid Splash', level: 0 })
  })

  it('does not assign a spell to a non-scroll item', () => {
    const thresholds: RarityThreshold[] = [{ maxRoll: 100, rarity: 'common' }]
    const items = [makeItem({ name: 'Potion of Healing', category: 'potions', themes: [] })]
    mockRandomSequence([0, 0])

    const [roll] = rollMagicItems(1, thresholds, ANY_THEME, items, [
      { name: 'Cure Wounds', level: 1 },
    ])

    expect(roll.spell).toBeUndefined()
  })

  it('leaves a spell scroll without a spell when none match its level', () => {
    const thresholds: RarityThreshold[] = [{ maxRoll: 100, rarity: 'common' }]
    const items = [
      makeItem({ name: 'Spell Scroll (Level 5)', category: 'scrolls', themes: [] }),
    ]
    mockRandomSequence([0, 0])

    const [roll] = rollMagicItems(1, thresholds, ANY_THEME, items, [
      { name: 'Fireball', level: 3 },
    ])

    expect(roll.spell).toBeUndefined()
  })

  it('reports no item when the rarity has no candidates', () => {
    const thresholds: RarityThreshold[] = [{ maxRoll: 100, rarity: 'common' }]
    const items = [makeItem({ name: 'Rare Staff', rarity: 'rare', category: 'staffs' })]
    mockRandomSequence([0])

    expect(rollMagicItems(1, thresholds, ANY_THEME, items)).toEqual([
      { rarityRoll: 1, rarity: 'common', item: null },
    ])
  })

  it('returns no rolls when no items are requested', () => {
    mockRandomSequence([])

    expect(rollMagicItems(0, lowCrThresholds, ANY_THEME, [])).toEqual([])
  })
})

describe('rollIndividualTreasure', () => {
  it('rolls the low-CR band with a 1d2 - 1 item count', () => {
    mockRandom(0)

    expect(rollIndividualTreasure(2, ANY_THEME, [])).toEqual({
      kind: 'individual',
      diceExpression: '3d6',
      rolls: [1, 1, 1],
      multiplier: 1,
      amount: 3,
      denomination: 'GP',
      itemCountExpression: '1d2 - 1',
      itemCountRoll: 1,
      itemCount: 0,
      itemRolls: [],
    })
  })

  it('multiplies the middle band and rolls its magic items', () => {
    mockRandom(0.5)

    const treasure = rollIndividualTreasure(7, ANY_THEME, [])

    expect(treasure.diceExpression).toBe('2d8 × 10')
    expect(treasure.denomination).toBe('GP')
    expect(treasure.rolls).toEqual([5, 5])
    expect(treasure.amount).toBe(100)
    expect(treasure.itemCountExpression).toBe('1d2')
    expect(treasure.itemCount).toBe(2)
    expect(treasure.itemRolls).toEqual([
      { rarityRoll: 51, rarity: 'uncommon', item: null },
      { rarityRoll: 51, rarity: 'uncommon', item: null },
    ])
  })

  it('rolls the CR 11-16 band in platinum with a 1d3 item count', () => {
    mockRandom(0)

    const treasure = rollIndividualTreasure(12, ANY_THEME, [])

    expect(treasure.diceExpression).toBe('2d10 × 10')
    expect(treasure.denomination).toBe('PP')
    expect(treasure.amount).toBe(20)
    expect(treasure.itemCountExpression).toBe('1d3')
    expect(treasure.itemCount).toBe(1)
    expect(treasure.itemRolls).toHaveLength(1)
  })

  it('rolls the CR 17+ band in platinum with a 1d4 item count', () => {
    mockRandom(0)

    const treasure = rollIndividualTreasure(20, ANY_THEME, [])

    expect(treasure.diceExpression).toBe('2d8 × 100')
    expect(treasure.denomination).toBe('PP')
    expect(treasure.amount).toBe(200)
    expect(treasure.itemCountExpression).toBe('1d4')
  })

  it('throws a RangeError below the individual treasure table', () => {
    mockRandomSequence([])

    expect(() => rollIndividualTreasure(-1, ANY_THEME, [])).toThrow(RangeError)
  })
})

describe('rollHordeTreasure', () => {
  it('rolls the low-CR horde with a 1d4 - 1 item count', () => {
    mockRandom(0)

    expect(rollHordeTreasure(2, ANY_THEME, [])).toEqual({
      kind: 'horde',
      currency: {
        diceExpression: '2d4 × 100',
        rolls: [1, 1],
        multiplier: 100,
        amount: 200,
        denomination: 'GP',
      },
      itemCountExpression: '1d4 - 1',
      itemCountRoll: 1,
      itemCount: 0,
      itemRolls: [],
    })
  })

  it('labels the CR 5-10 item count as 1d3 and sums the currency dice', () => {
    mockRandom(0.1)

    const treasure = rollHordeTreasure(7, ANY_THEME, [])

    expect(treasure.currency.diceExpression).toBe('8d10 × 100')
    expect(treasure.currency.rolls).toEqual([2, 2, 2, 2, 2, 2, 2, 2])
    expect(treasure.currency.amount).toBe(1600)
    expect(treasure.itemCountExpression).toBe('1d3')
    expect(treasure.itemCountRoll).toBe(1)
    expect(treasure.itemCount).toBe(1)
    expect(treasure.itemRolls).toEqual([{ rarityRoll: 11, rarity: 'common', item: null }])
  })

  it('rolls the CR 11-16 horde band with a 1d4 item count', () => {
    mockRandom(0)

    const treasure = rollHordeTreasure(12, ANY_THEME, [])

    expect(treasure.currency.diceExpression).toBe('8d8 × 1000')
    expect(treasure.currency.amount).toBe(8000)
    expect(treasure.itemCountExpression).toBe('1d4')
  })

  it('rolls the CR 17+ horde band with a 1d6 item count', () => {
    mockRandom(0)

    const treasure = rollHordeTreasure(18, ANY_THEME, [])

    expect(treasure.currency.diceExpression).toBe('6d10 × 10000')
    expect(treasure.currency.amount).toBe(60000)
    expect(treasure.itemCountExpression).toBe('1d6')
  })

  it('passes the theme through to each magic-item roll', () => {
    mockRandom(0)
    const items = [
      makeItem({ name: 'Relic Blade', themes: ['relics'] }),
      makeItem({ name: 'Arcane Focus', themes: ['arcana'] }),
    ]

    const treasure = rollHordeTreasure(7, 'relics', items)

    expect(treasure.itemCount).toBe(1)
    expect(treasure.itemRolls[0].item?.name).toBe('Relic Blade')
  })

  it('throws a RangeError below the horde treasure table', () => {
    mockRandomSequence([])

    expect(() => rollHordeTreasure(-1, ANY_THEME, [])).toThrow(RangeError)
  })
})
