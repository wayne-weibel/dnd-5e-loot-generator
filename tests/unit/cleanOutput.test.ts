import { describe, expect, it } from 'vitest'
import { buildCleanOutput, getCleanTreasureOutput } from '../../src/services/cleanOutput'
import type {
  CoinConversion,
  HordeTreasure,
  IndividualTreasure,
  LootRequest,
  MagicItemRoll,
  ObjectReplacement,
} from '../../src/types'

/** Individual treasure with a fixed 3 GP roll. */
const individualTreasure: IndividualTreasure = {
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
}

/** Horde treasure with a fixed 200 GP roll. */
const hordeTreasure: HordeTreasure = {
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
}

/** 50% conversion of a 100 GP hoard into smaller coins. */
const coinConversion: CoinConversion = {
  percentage: 50,
  targetValue: 50,
  convertedValue: 30.11,
  remainingGoldValue: 69.89,
  coins: { PP: 1, SP: 201, CP: 1 },
}

/** 50% object replacement of a 100 GP hoard, leaving 60 GP. */
const objectReplacement: ObjectReplacement = {
  percentage: 50,
  targetValue: 50,
  replacedValue: 40,
  remainingGoldValue: 60,
  selectedObjects: [
    {
      object: {
        name: 'Ruby',
        description: 'A deep red gemstone.',
        category: 'gemstones',
        themes: ['arcana'],
        value: 40,
      },
      count: 2,
    },
  ],
}

/**
 * Builds a loot request for clean-output tests.
 * @param overrides Fields to replace on the default request.
 * @returns A complete loot request.
 */
function makeRequest(overrides: Partial<LootRequest> = {}): LootRequest {
  return {
    challengeRating: 2,
    challengeRatingLabel: '2',
    theme: 'any',
    group: 'individual',
    treasure: individualTreasure,
    objectReplacement: null,
    coinConversion: null,
    ...overrides,
  }
}

/**
 * Builds a magic-item roll for the clean-output item list.
 * @param name Item name.
 * @param rarity Item rarity.
 * @param link Optional item link.
 * @returns A magic-item roll.
 */
function makeItemRoll(
  name: string,
  rarity: MagicItemRoll['rarity'],
  link?: string,
): MagicItemRoll {
  return {
    rarityRoll: 1,
    rarity,
    item: {
      name,
      rarity,
      category: 'potions',
      themes: [],
      ...(link ? { link } : {}),
    },
  }
}

describe('getCleanTreasureOutput', () => {
  it('reports individual treasure coins in their denomination', () => {
    expect(getCleanTreasureOutput(makeRequest())).toEqual({
      coins: ['3 GP'],
      magicItems: [],
      objects: [],
    })
  })

  it('reports horde currency in gold', () => {
    const request = makeRequest({ group: 'horde', treasure: hordeTreasure })

    expect(getCleanTreasureOutput(request).coins).toEqual(['200 GP'])
  })

  it('prefers coin conversion over object replacement and the raw roll', () => {
    const request = makeRequest({ objectReplacement, coinConversion })

    expect(getCleanTreasureOutput(request).coins).toEqual(['1 PP', '69 GP', '209 SP', '10 CP'])
  })

  it('uses the remaining value after object replacement when no coins were converted', () => {
    const output = getCleanTreasureOutput(makeRequest({ objectReplacement }))

    expect(output.coins).toEqual(['60 GP'])
    expect(output.objects).toEqual([
      { name: 'Ruby', category: 'gemstones', count: 2, value: '80 GP' },
    ])
  })

  it('counts duplicate magic items and keeps their link', () => {
    const request = makeRequest({
      treasure: {
        ...individualTreasure,
        itemRolls: [
          makeItemRoll('Potion of Healing', 'common', 'https://example.com/potion'),
          makeItemRoll('Potion of Healing', 'common', 'https://example.com/potion'),
        ],
      },
    })

    expect(getCleanTreasureOutput(request).magicItems).toEqual([
      {
        name: 'Potion of Healing',
        rarity: 'common',
        count: 2,
        link: 'https://example.com/potion',
      },
    ])
  })

  it('keeps the same item name and rarity apart when the links differ', () => {
    const request = makeRequest({
      treasure: {
        ...individualTreasure,
        itemRolls: [
          makeItemRoll('Potion of Healing', 'common'),
          makeItemRoll('Potion of Healing', 'epic'),
        ],
      },
    })

    expect(getCleanTreasureOutput(request).magicItems).toEqual([
      { name: 'Potion of Healing', rarity: 'common', count: 1 },
      { name: 'Potion of Healing', rarity: 'epic', count: 1 },
    ])
  })

  it('skips rolls that found no item', () => {
    const request = makeRequest({
      treasure: {
        ...individualTreasure,
        itemRolls: [
          { rarityRoll: 1, rarity: 'common', item: null },
          makeItemRoll('Potion of Healing', 'common'),
        ],
      },
    })

    expect(getCleanTreasureOutput(request).magicItems).toEqual([
      { name: 'Potion of Healing', rarity: 'common', count: 1 },
    ])
  })
})

describe('buildCleanOutput', () => {
  it('prints empty sections when nothing was generated', () => {
    expect(buildCleanOutput(makeRequest())).toBe(
      [
        'Coins',
        '- 3 GP',
        '',
        'Magic Items',
        '- None',
        '',
        'Objects',
        '- None',
      ].join('\n'),
    )
  })

  it('renders linked items with counts and readable rarities', () => {
    const request = makeRequest({
      treasure: {
        ...individualTreasure,
        itemRolls: [
          makeItemRoll('Potion of Healing', 'common', 'https://example.com/potion'),
          makeItemRoll('Potion of Healing', 'common', 'https://example.com/potion'),
          makeItemRoll('Ring of Power', 'epic'),
        ],
      },
    })

    expect(buildCleanOutput(request)).toBe(
      [
        'Coins',
        '- 3 GP',
        '',
        'Magic Items',
        '- 2 × [Potion of Healing](https://example.com/potion) (Common)',
        '- Ring of Power (Very Rare (Epic))',
        '',
        'Objects',
        '- None',
      ].join('\n'),
    )
  })

  it('groups objects under category headings with counts and values', () => {
    const request = makeRequest({
      objectReplacement: {
        ...objectReplacement,
        selectedObjects: [
          ...objectReplacement.selectedObjects,
          {
            object: {
              name: 'Oddity',
              description: 'An unidentified curiosity.',
              category: 'curiosities',
              themes: [],
              value: 5,
            },
            count: 1,
          },
        ],
      },
    })

    expect(buildCleanOutput(request)).toBe(
      [
        'Coins',
        '- 60 GP',
        '',
        'Magic Items',
        '- None',
        '',
        'Gemstones',
        '- 2 × Ruby (80 GP)',
        '',
        'curiosities',
        '- Oddity (5 GP)',
      ].join('\n'),
    )
  })
})
