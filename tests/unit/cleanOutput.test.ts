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
 * @param description Optional source-item description used as hover tooltip.
 * @returns A magic-item roll.
 */
function makeItemRoll(
  name: string,
  rarity: MagicItemRoll['rarity'],
  link?: string,
  description?: string,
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
      ...(description ? { description } : {}),
    },
  }
}

/**
 * Builds a spell-scroll roll with an assigned spell for the clean-output list.
 * @param spellName Spell held by the scroll.
 * @param description Optional assigned spell description used as hover tooltip.
 * @returns A magic-item roll for a level 1 spell scroll.
 */
function makeScrollRoll(spellName: string, description?: string): MagicItemRoll {
  return {
    rarityRoll: 1,
    rarity: 'common',
    item: {
      name: 'Spell Scroll (Level 1)',
      rarity: 'common',
      category: 'scrolls',
      themes: [],
      description: 'A spell scroll bears the words of a single spell.',
    },
    spell: { name: spellName, level: 1, ...(description ? { description } : {}) },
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
      {
        name: 'Ruby',
        category: 'gemstones',
        count: 2,
        value: '80 GP',
        tooltip: 'A deep red gemstone.',
      },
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

  it('names the spell held by a spell scroll', () => {
    const request = makeRequest({
      treasure: {
        ...individualTreasure,
        itemRolls: [makeScrollRoll('Fireball')],
      },
    })

    expect(getCleanTreasureOutput(request).magicItems).toEqual([
      {
        name: 'Spell Scroll (Level 1)',
        rarity: 'common',
        count: 1,
        description: 'Contains the spell Fireball',
      },
    ])
  })

  it('keeps spell scrolls with different spells apart', () => {
    const request = makeRequest({
      treasure: {
        ...individualTreasure,
        itemRolls: [makeScrollRoll('Fireball'), makeScrollRoll('Cure Wounds')],
      },
    })

    expect(getCleanTreasureOutput(request).magicItems).toEqual([
      {
        name: 'Spell Scroll (Level 1)',
        rarity: 'common',
        count: 1,
        description: 'Contains the spell Fireball',
      },
      {
        name: 'Spell Scroll (Level 1)',
        rarity: 'common',
        count: 1,
        description: 'Contains the spell Cure Wounds',
      },
    ])
  })

  it('counts spell scrolls that hold the same spell together', () => {
    const request = makeRequest({
      treasure: {
        ...individualTreasure,
        itemRolls: [makeScrollRoll('Fireball'), makeScrollRoll('Fireball')],
      },
    })

    expect(getCleanTreasureOutput(request).magicItems).toEqual([
      {
        name: 'Spell Scroll (Level 1)',
        rarity: 'common',
        count: 2,
        description: 'Contains the spell Fireball',
      },
    ])
  })

  it('sets scroll tooltip from the assigned spell description without changing spell note description', () => {
    const request = makeRequest({
      treasure: {
        ...individualTreasure,
        itemRolls: [makeScrollRoll('Fireball', 'A bright streak flashes from your finger to a point you choose.')],
      },
    })

    expect(getCleanTreasureOutput(request).magicItems).toEqual([
      {
        name: 'Spell Scroll (Level 1)',
        rarity: 'common',
        count: 1,
        description: 'Contains the spell Fireball',
        tooltip: 'A bright streak flashes from your finger to a point you choose.',
      },
    ])
  })

  it('does not use the scroll item description as tooltip when spell description is missing', () => {
    const request = makeRequest({
      treasure: {
        ...individualTreasure,
        itemRolls: [makeScrollRoll('Fireball')],
      },
    })

    expect(getCleanTreasureOutput(request).magicItems).toEqual([
      {
        name: 'Spell Scroll (Level 1)',
        rarity: 'common',
        count: 1,
        description: 'Contains the spell Fireball',
      },
    ])
  })

  it('does not fall back to the scroll item description when a spell scroll has no assigned spell', () => {
    const request = makeRequest({
      treasure: {
        ...individualTreasure,
        itemRolls: [
          {
            rarityRoll: 1,
            rarity: 'common',
            item: {
              name: 'Spell Scroll (Level 1)',
              rarity: 'common',
              category: 'scrolls',
              themes: [],
              description: 'A spell scroll bears the words of a single spell.',
            },
          },
        ],
      },
    })

    expect(getCleanTreasureOutput(request).magicItems).toEqual([
      {
        name: 'Spell Scroll (Level 1)',
        rarity: 'common',
        count: 1,
      },
    ])
  })

  it('keeps a non-spell scroll item tooltip as its own description', () => {
    const request = makeRequest({
      treasure: {
        ...individualTreasure,
        itemRolls: [
          {
            rarityRoll: 1,
            rarity: 'rare',
            item: {
              name: 'Scroll of Protection',
              rarity: 'rare',
              category: 'scrolls',
              themes: [],
              description: 'Each creature of a specified type has disadvantage on attack rolls against you.',
            },
          },
        ],
      },
    })

    expect(getCleanTreasureOutput(request).magicItems).toEqual([
      {
        name: 'Scroll of Protection',
        rarity: 'rare',
        count: 1,
        tooltip: 'Each creature of a specified type has disadvantage on attack rolls against you.',
      },
    ])
  })

  it('sets tooltip from a non-scroll magic item description', () => {
    const request = makeRequest({
      treasure: {
        ...individualTreasure,
        itemRolls: [makeItemRoll('Bag of Holding', 'uncommon', undefined, 'This bag has an interior space considerably larger than its outside dimensions.')],
      },
    })

    expect(getCleanTreasureOutput(request).magicItems).toEqual([
      {
        name: 'Bag of Holding',
        rarity: 'uncommon',
        count: 1,
        tooltip: 'This bag has an interior space considerably larger than its outside dimensions.',
      },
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

  it('omits hover tooltips from copied text but keeps spell-note descriptions', () => {
    const request = makeRequest({
      treasure: {
        ...individualTreasure,
        itemRolls: [
          makeScrollRoll('Fireball', 'A bright streak flashes from your finger to a point you choose.'),
          makeItemRoll('Bag of Holding', 'uncommon', undefined, 'This bag has an interior space considerably larger than its outside dimensions.'),
        ],
      },
      objectReplacement,
    })

    const output = buildCleanOutput(request)

    expect(output).toContain('- Spell Scroll (Level 1) (Common): Contains the spell Fireball')
    expect(output).toContain('- Bag of Holding (Uncommon)')
    expect(output).not.toContain('bright streak flashes')
    expect(output).not.toContain('spell scroll bears the words')
    expect(output).not.toContain('interior space considerably larger')
    expect(output).not.toContain('A deep red gemstone.')
  })

  it('prints the assigned spell after a spell scroll', () => {
    const request = makeRequest({
      treasure: {
        ...individualTreasure,
        itemRolls: [makeScrollRoll('Fireball')],
      },
    })

    expect(buildCleanOutput(request)).toBe(
      [
        'Coins',
        '- 3 GP',
        '',
        'Magic Items',
        '- Spell Scroll (Level 1) (Common): Contains the spell Fireball',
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
