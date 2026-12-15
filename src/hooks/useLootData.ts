/**
 * Loads the generator's runtime JSON data and tracks its loading state.
 */

import { useEffect, useState } from 'react'

import { fetchLootData, fetchValuableObjects } from '../services/lootDataLoader'
import type { MagicItem, Spell, ValuableObject } from '../types'

/** Everything the generator form and roll logic need from the loaded data. */
export interface LootDataState {
  themes: string[]
  items: MagicItem[]
  spells: Spell[]
  objects: ValuableObject[]
  selectedTheme: string
  setSelectedTheme: (theme: string) => void
  loadError: string
  isLoading: boolean
  isObjectsLoading: boolean
  objectsLoadError: string
}

/**
 * Fetches the theme, magic-item, spell, and valuable-object data on mount.
 * @returns The loaded data, the selected theme, and load flags.
 */
export function useLootData(): LootDataState {
  const [themes, setThemes] = useState<string[]>([])
  const [items, setItems] = useState<MagicItem[]>([])
  const [spells, setSpells] = useState<Spell[]>([])
  const [objects, setObjects] = useState<ValuableObject[]>([])
  const [selectedTheme, setSelectedTheme] = useState('')
  const [loadError, setLoadError] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isObjectsLoading, setIsObjectsLoading] = useState(true)
  const [objectsLoadError, setObjectsLoadError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function loadLootData() {
      try {
        const {
          themes: themeOptions,
          items: magicItems,
          spells: spellOptions,
        } = await fetchLootData(controller.signal)

        setThemes(themeOptions)
        setItems(magicItems)
        setSpells(spellOptions)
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

    async function loadObjects() {
      try {
        const valuableObjects = await fetchValuableObjects(controller.signal)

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

  return {
    themes,
    items,
    spells,
    objects,
    selectedTheme,
    setSelectedTheme,
    loadError,
    isLoading,
    isObjectsLoading,
    objectsLoadError,
  }
}
