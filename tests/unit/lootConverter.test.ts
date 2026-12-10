import { afterEach, describe, expect, it, vi } from 'vitest'
import { ANY_THEME } from '../../src/constants'
import { convertRemainingCoins, substituteObjects } from '../../src/services/lootConverter'
import type { ValuableObject } from '../../src/types'
import { mockRandom, mockRandomSequence } from './randomMock'

/**
 * Builds a valuable object for substitution tests.
 * @param overrides Fields to replace on the default object.
 * @returns A complete valuable object.
 */
function makeObject(overrides: Partial<ValuableObject> = {}): ValuableObject {
  return {
    name: 'Gemstone',
    description: 'A cut gem.',
    category: 'gemstones',
    themes: ['arcana'],
    value: 10,
    ...overrides,
  }
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('substituteObjects', () => {
  it('replaces affordable objects and leaves the rest as gold', () => {
    const gemstone = makeObject({ name: 'Ruby', value: 40 })
    const artObject = makeObject({ name: 'Painting', category: 'art-objects', value: 60 })
    mockRandomSequence([0])

    const replacement = substituteObjects(100, 50, ANY_THEME, [gemstone, artObject])

    expect(replacement).toEqual({
      percentage: 50,
      targetValue: 50,
      replacedValue: 40,
      remainingGoldValue: 60,
      selectedObjects: [{ object: gemstone, count: 1 }],
    })
  })

  it('never exceeds the percentage target', () => {
    mockRandom(0)

    const replacement = substituteObjects(10, 100, ANY_THEME, [makeObject({ value: 2 })])

    expect(replacement.targetValue).toBe(10)
    expect(replacement.replacedValue).toBe(8)
    expect(replacement.remainingGoldValue).toBe(2)
    expect(replacement.replacedValue).toBeLessThanOrEqual(replacement.targetValue)
  })

  it('groups repeated selections under one entry with a count', () => {
    mockRandom(0)

    const replacement = substituteObjects(100, 100, ANY_THEME, [makeObject({ value: 10 })])

    expect(replacement.selectedObjects).toHaveLength(1)
    expect(replacement.selectedObjects[0].count).toBe(9)
    expect(replacement.replacedValue).toBe(90)
    expect(replacement.remainingGoldValue).toBe(10)
  })

  it('only selects objects that carry the chosen theme', () => {
    const relicGem = makeObject({ name: 'Relic Gem', themes: ['relics'], value: 5 })
    const arcaneGem = makeObject({ name: 'Arcane Gem', themes: ['arcana'], value: 5 })
    mockRandom(0.99)

    const replacement = substituteObjects(100, 10, 'relics', [arcaneGem, relicGem])

    expect(replacement.selectedObjects).toEqual([{ object: relicGem, count: 1 }])
    expect(replacement.replacedValue).toBe(5)
    expect(replacement.remainingGoldValue).toBe(95)
  })

  it('selects any themed object when the theme is Any', () => {
    const arcaneGem = makeObject({ name: 'Arcane Gem', themes: ['arcana'], value: 5 })
    const relicGem = makeObject({ name: 'Relic Gem', themes: ['relics'], value: 5 })
    mockRandom(0.99)

    const replacement = substituteObjects(100, 10, ANY_THEME, [arcaneGem, relicGem])

    expect(replacement.selectedObjects).toEqual([{ object: relicGem, count: 1 }])
  })

  it('selects nothing at 0 percent', () => {
    mockRandomSequence([])

    expect(substituteObjects(100, 0, ANY_THEME, [makeObject({ value: 1 })])).toEqual({
      percentage: 0,
      targetValue: 0,
      replacedValue: 0,
      remainingGoldValue: 100,
      selectedObjects: [],
    })
  })

  it('stops with nothing replaced when no object is affordable', () => {
    mockRandomSequence([])

    const replacement = substituteObjects(100, 10, ANY_THEME, [makeObject({ value: 50 })])

    expect(replacement.selectedObjects).toEqual([])
    expect(replacement.replacedValue).toBe(0)
    expect(replacement.remainingGoldValue).toBe(100)
    expect(replacement.targetValue).toBe(10)
  })

  it('ignores objects without a positive value', () => {
    mockRandomSequence([])

    const replacement = substituteObjects(100, 50, ANY_THEME, [makeObject({ value: 0 })])

    expect(replacement.selectedObjects).toEqual([])
    expect(replacement.replacedValue).toBe(0)
  })
})

describe('convertRemainingCoins', () => {
  it('converts nothing at 0 percent', () => {
    mockRandomSequence([])

    expect(convertRemainingCoins(100, 0)).toEqual({
      percentage: 0,
      targetValue: 0,
      convertedValue: 0,
      remainingGoldValue: 100,
      coins: { PP: 0, SP: 0, CP: 0 },
    })
  })

  it('converts platinum before silver and copper', () => {
    mockRandomSequence([0, 0.5, 0])

    const conversion = convertRemainingCoins(100, 50)

    expect(conversion.coins).toEqual({ PP: 1, SP: 201, CP: 1 })
    expect(conversion.targetValue).toBe(50)
    expect(conversion.convertedValue).toBe(30.11)
    expect(conversion.remainingGoldValue).toBe(69.89)
    expect(conversion.convertedValue + conversion.remainingGoldValue).toBe(100)
  })

  it('converts the whole target without exceeding the total balance', () => {
    mockRandomSequence([0.5, 0.99, 0])

    const conversion = convertRemainingCoins(100, 100)

    expect(conversion.coins).toEqual({ PP: 6, SP: 397, CP: 1 })
    expect(conversion.convertedValue).toBe(99.71)
    expect(conversion.remainingGoldValue).toBe(0.29)
    expect(conversion.convertedValue + conversion.remainingGoldValue).toBe(100)
  })

  it('skips denominations larger than the remaining target', () => {
    mockRandomSequence([0, 0])

    const conversion = convertRemainingCoins(2, 100)

    expect(conversion.coins).toEqual({ PP: 0, SP: 1, CP: 1 })
    expect(conversion.convertedValue).toBe(0.11)
    expect(conversion.remainingGoldValue).toBe(1.89)
  })

  it('falls through to copper when only copper fits', () => {
    mockRandomSequence([0])

    const conversion = convertRemainingCoins(0.05, 100)

    expect(conversion.coins).toEqual({ PP: 0, SP: 0, CP: 1 })
    expect(conversion.convertedValue).toBe(0.01)
    expect(conversion.remainingGoldValue).toBe(0.04)
  })
})
