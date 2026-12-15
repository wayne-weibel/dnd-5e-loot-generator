import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchLootData, fetchValuableObjects } from '../../src/services/lootDataLoader'

/**
 * Builds a minimal fetch Response stub for loader tests.
 * @param body Parsed JSON payload returned by the response.
 * @param options HTTP metadata for the stubbed response.
 * @returns A Response-like object consumed by the loader.
 */
function makeResponse(
  body: unknown,
  options: { ok?: boolean; status?: number } = {},
): Response {
  return {
    ok: options.ok ?? true,
    status: options.status ?? 200,
    json: async () => body,
  } as unknown as Response
}

describe('lootDataLoader', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  describe('fetchLootData', () => {
    it('returns validated themes, magic items, and spells when every request succeeds', async () => {
      const schema = {
        items: {
          properties: {
            themes: {
              items: { enum: ['arcana', 'relics'] },
            },
          },
        },
      }
      const items = [
        {
          name: 'Potion of Healing',
          rarity: 'common',
          category: 'potions',
          themes: ['relics'],
        },
      ]
      const spells = [
        { name: 'Fireball', level: 3 },
        { name: 'Acid Splash', level: 0 },
      ]
      const fetchMock = vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(makeResponse(schema))
        .mockResolvedValueOnce(makeResponse(items))
        .mockResolvedValueOnce(makeResponse(spells))
      vi.stubGlobal('fetch', fetchMock)
      const signal = new AbortController().signal

      const result = await fetchLootData(signal)

      expect(result).toEqual({ themes: ['arcana', 'relics'], items, spells })
      expect(fetchMock).toHaveBeenCalledTimes(3)
      expect(fetchMock).toHaveBeenNthCalledWith(
        1,
        `${import.meta.env.BASE_URL}items.schema.json`,
        { signal },
      )
      expect(fetchMock).toHaveBeenNthCalledWith(
        2,
        `${import.meta.env.BASE_URL}items.json`,
        { signal },
      )
      expect(fetchMock).toHaveBeenNthCalledWith(
        3,
        `${import.meta.env.BASE_URL}spells.json`,
        { signal },
      )
    })

    it('throws when the schema request is not ok', async () => {
      const fetchMock = vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(makeResponse(null, { ok: false, status: 503 }))
        .mockResolvedValueOnce(makeResponse([]))
        .mockResolvedValueOnce(makeResponse([]))
      vi.stubGlobal('fetch', fetchMock)

      await expect(fetchLootData(new AbortController().signal)).rejects.toThrow(
        'Could not load theme options (503).',
      )
    })

    it('throws when the items request is not ok', async () => {
      const schema = {
        items: { properties: { themes: { items: { enum: ['arcana'] } } } },
      }
      const fetchMock = vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(makeResponse(schema))
        .mockResolvedValueOnce(makeResponse(null, { ok: false, status: 404 }))
        .mockResolvedValueOnce(makeResponse([]))
      vi.stubGlobal('fetch', fetchMock)

      await expect(fetchLootData(new AbortController().signal)).rejects.toThrow(
        'Could not load magic items (404).',
      )
    })

    it('throws when the spells request is not ok', async () => {
      const schema = {
        items: { properties: { themes: { items: { enum: ['arcana'] } } } },
      }
      const fetchMock = vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(makeResponse(schema))
        .mockResolvedValueOnce(makeResponse([]))
        .mockResolvedValueOnce(makeResponse(null, { ok: false, status: 500 }))
      vi.stubGlobal('fetch', fetchMock)

      await expect(fetchLootData(new AbortController().signal)).rejects.toThrow(
        'Could not load spells (500).',
      )
    })

    it('throws when the schema contains no theme options', async () => {
      const schema = { items: { properties: { themes: { items: { enum: [] } } } } }
      const items = [
        { name: 'Wand', rarity: 'rare', category: 'wands', themes: [] },
      ]
      const spells = [{ name: 'Fireball', level: 3 }]
      const fetchMock = vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(makeResponse(schema))
        .mockResolvedValueOnce(makeResponse(items))
        .mockResolvedValueOnce(makeResponse(spells))
      vi.stubGlobal('fetch', fetchMock)

      await expect(fetchLootData(new AbortController().signal)).rejects.toThrow(
        'The items schema does not contain any theme options.',
      )
    })

    it('throws when the items data contains no magic items', async () => {
      const schema = {
        items: { properties: { themes: { items: { enum: ['arcana'] } } } },
      }
      const fetchMock = vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(makeResponse(schema))
        .mockResolvedValueOnce(makeResponse([]))
        .mockResolvedValueOnce(makeResponse([{ name: 'Fireball', level: 3 }]))
      vi.stubGlobal('fetch', fetchMock)

      await expect(fetchLootData(new AbortController().signal)).rejects.toThrow(
        'The magic-item data does not contain any items.',
      )
    })

    it('throws when the spells data contains no spells', async () => {
      const schema = {
        items: { properties: { themes: { items: { enum: ['arcana'] } } } },
      }
      const fetchMock = vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(makeResponse(schema))
        .mockResolvedValueOnce(makeResponse([
          { name: 'Wand', rarity: 'rare', category: 'wands', themes: [] },
        ]))
        .mockResolvedValueOnce(makeResponse([]))
      vi.stubGlobal('fetch', fetchMock)

      await expect(fetchLootData(new AbortController().signal)).rejects.toThrow(
        'The spell data does not contain any spells.',
      )
    })
  })

  describe('fetchValuableObjects', () => {
    it('returns parsed valuable objects when the request succeeds', async () => {
      const objects = [
        {
          name: 'Ruby',
          description: 'A deep red gemstone.',
          category: 'gemstones',
          themes: ['arcana'],
          value: 250,
        },
      ]
      const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(makeResponse(objects))
      vi.stubGlobal('fetch', fetchMock)
      const signal = new AbortController().signal

      const result = await fetchValuableObjects(signal)

      expect(result).toEqual(objects)
      expect(fetchMock).toHaveBeenCalledTimes(1)
      expect(fetchMock).toHaveBeenCalledWith(`${import.meta.env.BASE_URL}objects.json`, {
        signal,
      })
    })

    it('throws when the objects request is not ok', async () => {
      const fetchMock = vi
        .fn<typeof fetch>()
        .mockResolvedValue(makeResponse(null, { ok: false, status: 500 }))
      vi.stubGlobal('fetch', fetchMock)

      await expect(fetchValuableObjects(new AbortController().signal)).rejects.toThrow(
        'Could not load objects (500).',
      )
    })

    it('throws when the objects data contains no valuables', async () => {
      const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(makeResponse([]))
      vi.stubGlobal('fetch', fetchMock)

      await expect(fetchValuableObjects(new AbortController().signal)).rejects.toThrow(
        'The objects data does not contain any valuables.',
      )
    })
  })
})
