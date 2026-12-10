import { describe, expect, it } from 'vitest'
import {
  formatCoinDenominations,
  formatCoinPurse,
  formatCoinValue,
  formatGold,
  formatRarity,
  groupCleanOutputObjects,
} from '../../src/services/lootFormatter'
import type { CleanOutputObject } from '../../src/types'

/**
 * Builds a clean-output object for grouping tests.
 * @param overrides Fields to replace on the default object.
 * @returns A complete clean-output object.
 */
function makeOutputObject(overrides: Partial<CleanOutputObject> = {}): CleanOutputObject {
  return { name: 'Gemstone', category: 'gemstones', count: 1, value: '10 GP', ...overrides }
}

describe('formatGold', () => {
  it('formats integers without a fractional part', () => {
    expect(formatGold(0)).toBe('0')
    expect(formatGold(10)).toBe('10')
    expect(formatGold(999)).toBe('999')
  })

  it('formats fractional values using the locale maximumFractionDigits rule', () => {
    const formatExpected = (value: number) =>
      new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(value)

    expect(formatGold(1.5)).toBe(formatExpected(1.5))
    expect(formatGold(1.25)).toBe(formatExpected(1.25))
    expect(formatGold(1.999)).toBe(formatExpected(1.999))
  })
})

describe('formatCoinValue', () => {
  it.each([
    [0, '0 GP'],
    [20, '20 GP'],
    [1.5, '1 GP, 5 SP'],
    [0.05, '5 CP'],
    [12.34, '12 GP, 3 SP, 4 CP'],
    [1.999, '2 GP'],
  ])('formats %s GP as %s', (value, expected) => {
    expect(formatCoinValue(value)).toBe(expected)
  })
})

describe('formatCoinDenominations', () => {
  it('returns one entry per nonzero denomination in PP, GP, SP, CP order', () => {
    expect(formatCoinDenominations(5.55, { PP: 1, SP: 0, CP: 0 })).toEqual([
      '1 PP',
      '5 GP',
      '5 SP',
      '5 CP',
    ])
  })

  it('adds converted coins to the remaining gold balance', () => {
    expect(formatCoinDenominations(0, { PP: 2, SP: 3, CP: 4 })).toEqual([
      '2 PP',
      '3 SP',
      '4 CP',
    ])
  })

  it('omits zero denominations', () => {
    expect(formatCoinDenominations(10, { PP: 0, SP: 0, CP: 0 })).toEqual(['10 GP'])
  })

  it('falls back to 0 GP when every denomination is zero', () => {
    expect(formatCoinDenominations(0, { PP: 0, SP: 0, CP: 0 })).toEqual(['0 GP'])
  })
})

describe('formatCoinPurse', () => {
  it('joins the denominations with commas', () => {
    expect(formatCoinPurse(69.89, { PP: 1, SP: 201, CP: 1 })).toBe(
      '1 PP, 69 GP, 209 SP, 10 CP',
    )
  })
})

describe('formatRarity', () => {
  it.each([
    ['common', 'Common'],
    ['uncommon', 'Uncommon'],
    ['rare', 'Rare'],
    ['epic', 'Very Rare (Epic)'],
    ['legendary', 'Legendary'],
    ['artifact', 'Artifact'],
  ] as const)('formats %s as %s', (rarity, expected) => {
    expect(formatRarity(rarity)).toBe(expected)
  })
})

describe('groupCleanOutputObjects', () => {
  it('groups objects in the configured category order', () => {
    const artObject = makeOutputObject({ name: 'Painting', category: 'art-objects' })
    const gemstone = makeOutputObject({ name: 'Ruby' })
    const bar = makeOutputObject({ name: 'Gold Bar', category: 'trade-bars' })

    expect(groupCleanOutputObjects([artObject, gemstone, bar])).toEqual([
      { category: 'gemstones', objects: [gemstone] },
      { category: 'trade-bars', objects: [bar] },
      { category: 'art-objects', objects: [artObject] },
    ])
  })

  it('keeps unknown categories after the known ones in first-seen order', () => {
    const gemstone = makeOutputObject({ name: 'Ruby' })
    const oddity = makeOutputObject({ name: 'Oddity', category: 'curiosities' })
    const trinket = makeOutputObject({ name: 'Trinket', category: 'trinkets' })

    expect(groupCleanOutputObjects([oddity, gemstone, trinket])).toEqual([
      { category: 'gemstones', objects: [gemstone] },
      { category: 'curiosities', objects: [oddity] },
      { category: 'trinkets', objects: [trinket] },
    ])
  })

  it('keeps objects within a category in input order', () => {
    const first = makeOutputObject({ name: 'Ruby', count: 2 })
    const second = makeOutputObject({ name: 'Sapphire' })

    expect(groupCleanOutputObjects([first, second])).toEqual([
      { category: 'gemstones', objects: [first, second] },
    ])
  })

  it('returns no groups for an empty list', () => {
    expect(groupCleanOutputObjects([])).toEqual([])
  })
})
