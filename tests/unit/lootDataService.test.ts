import { describe, expect, it } from 'vitest'
import {
  getThemeOptions,
  parseChallengeRating,
  parseMagicItems,
  parseSpells,
  parseValuableObjects,
} from '../../src/services/lootDataService'

describe('parseChallengeRating', () => {
  it.each([
    ['0', 0],
    ['30', 30],
    ['1', 1],
    ['17', 17],
    ['1/8', 0.125],
    ['1/4', 0.25],
    ['1/2', 0.5],
    ['0.125', 0.125],
    ['0.25', 0.25],
    ['0.5', 0.5],
    ['.125', 0.125],
    ['.25', 0.25],
    ['.5', 0.5],
    ['  7  ', 7],
    [' 1/4 ', 0.25],
  ])('parses %s as %s', (input, expected) => {
    expect(parseChallengeRating(input)).toBe(expected)
  })

  it.each([
    ['', 'empty input'],
    ['   ', 'whitespace only'],
    ['31', 'above the supported maximum'],
    ['-1', 'negative rating'],
    ['abc', 'non-numeric input'],
    ['30.5', 'decimal above the fraction list'],
    ['1/3', 'unsupported fraction'],
    ['1/8.5', 'malformed fraction'],
  ])('rejects %s (%s)', (input) => {
    expect(parseChallengeRating(input)).toBeNull()
  })
})

describe('parseMagicItems', () => {
  it('keeps required fields and optional strings', () => {
    const items = parseMagicItems([
      {
        name: 'Potion of Healing',
        rarity: 'common',
        category: 'potions',
        themes: ['relics'],
        description: 'Restores hit points.',
        link: 'https://example.com/potion-of-healing',
      },
      { name: 'Cloak of Elvenkind', rarity: 'uncommon', category: 'wondrous-items', themes: [] },
    ])

    expect(items).toEqual([
      {
        name: 'Potion of Healing',
        rarity: 'common',
        category: 'potions',
        themes: ['relics'],
        description: 'Restores hit points.',
        link: 'https://example.com/potion-of-healing',
      },
      { name: 'Cloak of Elvenkind', rarity: 'uncommon', category: 'wondrous-items', themes: [] },
    ])
    expect('description' in items[1]).toBe(false)
    expect('link' in items[1]).toBe(false)
  })

  it('accepts an empty item list', () => {
    expect(parseMagicItems([])).toEqual([])
  })

  it.each([
    ['non-array data', { items: [] }],
    ['null entry', [null]],
    ['non-object entry', ['Potion of Healing']],
    ['unknown rarity', [{ name: 'Oddity', rarity: 'mythic', category: 'wands', themes: [] }]],
    ['missing category', [{ name: 'Oddity', rarity: 'rare', themes: [] }]],
    ['non-array themes', [{ name: 'Oddity', rarity: 'rare', category: 'wands', themes: 'relics' }]],
    ['non-string theme', [{ name: 'Oddity', rarity: 'rare', category: 'wands', themes: [7] }]],
    [
      'non-string description',
      [{ name: 'Oddity', rarity: 'rare', category: 'wands', themes: [], description: 7 }],
    ],
    [
      'non-string link',
      [{ name: 'Oddity', rarity: 'rare', category: 'wands', themes: [], link: 7 }],
    ],
  ])('throws for %s', (_label, value) => {
    expect(() => parseMagicItems(value)).toThrow(Error)
  })
})

describe('parseSpells', () => {
  it('keeps each spell name, level, and optional description', () => {
    const spells = parseSpells([
      { name: 'Fireball', level: 3, school: 'evocation', description: 'A bright streak flashes.' },
      { name: 'Acid Splash', level: 0 },
    ])

    expect(spells).toEqual([
      { name: 'Fireball', level: 3, description: 'A bright streak flashes.' },
      { name: 'Acid Splash', level: 0 },
    ])
  })

  it('accepts an empty spell list', () => {
    expect(parseSpells([])).toEqual([])
  })

  it.each([
    ['non-array data', { name: 'Fireball', level: 3 }],
    ['null entry', [null]],
    ['non-object entry', ['Fireball']],
    ['missing name', [{ level: 3 }]],
    ['blank name', [{ name: '   ', level: 3 }]],
    ['missing level', [{ name: 'Fireball' }]],
    ['string level', [{ name: 'Fireball', level: '3' }]],
    ['fractional level', [{ name: 'Fireball', level: 1.5 }]],
    ['level below range', [{ name: 'Fireball', level: -1 }]],
    ['level above range', [{ name: 'Fireball', level: 10 }]],
    ['non-string description', [{ name: 'Fireball', level: 3, description: 7 }]],
  ])('throws for %s', (_label, value) => {
    expect(() => parseSpells(value)).toThrow(Error)
  })
})

describe('parseValuableObjects', () => {
  it('keeps required fields and numeric value', () => {
    const objects = parseValuableObjects([
      {
        name: 'Ruby',
        description: 'A deep red gemstone.',
        category: 'gemstones',
        themes: ['arcana'],
        value: 250,
      },
      {
        name: 'Silver Bar',
        description: 'Trade bar.',
        category: 'trade-bars',
        themes: [],
        value: 0,
      },
    ])

    expect(objects).toEqual([
      {
        name: 'Ruby',
        description: 'A deep red gemstone.',
        category: 'gemstones',
        themes: ['arcana'],
        value: 250,
      },
      {
        name: 'Silver Bar',
        description: 'Trade bar.',
        category: 'trade-bars',
        themes: [],
        value: 0,
      },
    ])
  })

  it.each([
    ['non-array data', { name: 'Ruby' }],
    ['null entry', [null]],
    ['non-object entry', ['Ruby']],
    [
      'missing description',
      [{ name: 'Ruby', category: 'gemstones', themes: [], value: 10 }],
    ],
    [
      'string value',
      [{ name: 'Ruby', description: '', category: 'gemstones', themes: [], value: '10' }],
    ],
    [
      'negative value',
      [{ name: 'Ruby', description: '', category: 'gemstones', themes: [], value: -1 }],
    ],
    [
      'non-finite value',
      [{ name: 'Ruby', description: '', category: 'gemstones', themes: [], value: Infinity }],
    ],
    [
      'non-string theme',
      [{ name: 'Ruby', description: '', category: 'gemstones', themes: [1], value: 10 }],
    ],
  ])('throws for %s', (_label, value) => {
    expect(() => parseValuableObjects(value)).toThrow(Error)
  })
})

describe('getThemeOptions', () => {
  it('reads the enum from the nested schema', () => {
    const schema = {
      items: {
        properties: {
          themes: {
            items: { enum: ['arcana', 'armaments', 'implements', 'relics'] },
          },
        },
      },
    }

    expect(getThemeOptions(schema)).toEqual(['arcana', 'armaments', 'implements', 'relics'])
  })

  it.each([
    ['null data', null],
    ['non-object data', 'schema'],
    ['missing themes enum', { items: { properties: { themes: {} } } }],
    ['non-array enum', { items: { properties: { themes: { items: { enum: 'arcana' } } } } }],
    [
      'non-string enum entry',
      { items: { properties: { themes: { items: { enum: ['arcana', 7] } } } } },
    ],
  ])('throws for %s', (_label, value) => {
    expect(() => getThemeOptions(value)).toThrow(Error)
  })
})
