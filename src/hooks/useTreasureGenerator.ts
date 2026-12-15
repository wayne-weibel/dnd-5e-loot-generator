/**
 * Owns the generator form state and turns a submitted form into a loot request.
 */

import { useRef, useState, type SubmitEvent } from 'react'

import { parseChallengeRating } from '../services/lootDataService'
import { buildCleanOutput } from '../services/cleanOutput'
import { convertRemainingCoins, substituteObjects } from '../services/lootConverter'
import { rollHordeTreasure, rollIndividualTreasure } from '../services/treasureRoller'
import type {
  CopyFeedback,
  LootGroup,
  LootRequest,
  MagicItem,
  Spell,
  ValuableObject,
} from '../types'

/** Arguments the generator needs from the loaded loot data. */
interface TreasureGeneratorOptions {
  items: MagicItem[]
  spells: Spell[]
  objects: ValuableObject[]
  selectedTheme: string
}

/** Form state, generated request, and handlers exposed to the form and preview. */
export interface TreasureGeneratorState {
  challengeRating: string
  challengeRatingError: string
  group: LootGroup
  replaceWithObjects: boolean
  replacementPercentage: number
  convertRemainingValue: boolean
  conversionPercentage: number
  request: LootRequest | null
  copyFeedback: CopyFeedback | null
  setChallengeRating: (value: string) => void
  setGroup: (group: LootGroup) => void
  setReplaceWithObjects: (value: boolean) => void
  setReplacementPercentage: (value: number) => void
  setConvertRemainingValue: (value: boolean) => void
  setConversionPercentage: (value: number) => void
  handleSubmit: (event: SubmitEvent<HTMLFormElement>) => void
  handleCopyOutput: () => void
  dismissCopyFeedback: (id: number) => void
}

/**
 * Tracks the encounter form and rolls treasure when it is submitted.
 * @param options Loaded items, objects, and the selected theme.
 * @returns Form state, the generated request, and its handlers.
 */
export function useTreasureGenerator({
  items,
  spells,
  objects,
  selectedTheme,
}: TreasureGeneratorOptions): TreasureGeneratorState {
  const [challengeRating, setChallengeRating] = useState('0')
  const [challengeRatingError, setChallengeRatingError] = useState('')
  const [group, setGroup] = useState<LootGroup>('individual')
  const [request, setRequest] = useState<LootRequest | null>(null)
  const [replaceWithObjects, setReplaceWithObjects] = useState(false)
  const [replacementPercentage, setReplacementPercentage] = useState(25)
  const [convertRemainingValue, setConvertRemainingValue] = useState(false)
  const [conversionPercentage, setConversionPercentage] = useState(25)
  const [copyFeedback, setCopyFeedback] = useState<CopyFeedback | null>(null)
  const copyFeedbackId = useRef(0)

  /**
   * Updates the challenge rating and clears a stale validation error.
   * @param value Raw text from the challenge-rating input.
   */
  function updateChallengeRating(value: string) {
    setChallengeRating(value)

    if (parseChallengeRating(value) !== null) {
      setChallengeRatingError('')
    }
  }

  /**
   * Saves the chosen encounter parameters for the settings preview.
   * @param event Submitted form event.
   */
  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const parsedChallengeRating = parseChallengeRating(challengeRating)

    if (
      parsedChallengeRating === null
      || !selectedTheme
      || items.length === 0
      || (replaceWithObjects && objects.length === 0)
    ) {
      if (parsedChallengeRating === null) {
        setChallengeRatingError(
          'Enter a whole number from 0 to 30, or 1/8, 1/4, or 1/2 (0.125, 0.25, 0.5).',
        )
      }

      return
    }

    setChallengeRatingError('')
    const treasure = group === 'individual'
      ? rollIndividualTreasure(parsedChallengeRating, selectedTheme, items, spells)
      : rollHordeTreasure(parsedChallengeRating, selectedTheme, items, spells)
    const totalGoldValue = treasure.kind === 'individual'
      ? treasure.amount * (treasure.denomination === 'PP' ? 10 : 1)
      : treasure.currency.amount
    const objectReplacement = replaceWithObjects
      ? substituteObjects(totalGoldValue, replacementPercentage, selectedTheme, objects)
      : null
    const remainingGoldValue = objectReplacement?.remainingGoldValue ?? totalGoldValue

    setCopyFeedback(null)
    setRequest({
      challengeRating: parsedChallengeRating,
      challengeRatingLabel: challengeRating.trim(),
      theme: selectedTheme,
      group,
      treasure,
      objectReplacement,
      coinConversion: convertRemainingValue
        ? convertRemainingCoins(remainingGoldValue, conversionPercentage)
        : null,
    })
  }

  /**
   * Shows transient feedback after a clipboard operation.
   * @param kind Whether the operation succeeded or failed.
   * @param message Feedback to display in the toast.
   */
  function showCopyFeedback(kind: CopyFeedback['kind'], message: string) {
    copyFeedbackId.current += 1
    setCopyFeedback({ id: copyFeedbackId.current, kind, message })
  }

  /**
   * Copies the generated treasure list and updates accessible feedback.
   * @returns A promise that resolves when copying completes.
   */
  async function copyOutput() {
    if (!request) {
      return
    }

    if (!navigator.clipboard) {
      showCopyFeedback('error', 'Clipboard access is unavailable in this browser.')
      return
    }

    try {
      await navigator.clipboard.writeText(buildCleanOutput(request))
      showCopyFeedback('success', 'Treasure list copied.')
    } catch (error) {
      showCopyFeedback(
        'error',
        error instanceof Error
          ? `Could not copy treasure list: ${error.message}`
          : 'Could not copy treasure list.',
      )
    }
  }

  /**
   * Starts a clipboard write without making the click handler await it.
   */
  function handleCopyOutput() {
    void copyOutput()
  }

  /**
   * Clears a toast once its exit animation ends, unless a newer one replaced it.
   * @param id Identifier of the toast that finished animating.
   */
  function dismissCopyFeedback(id: number) {
    setCopyFeedback((current) => (current?.id === id ? null : current))
  }

  return {
    challengeRating,
    challengeRatingError,
    group,
    replaceWithObjects,
    replacementPercentage,
    convertRemainingValue,
    conversionPercentage,
    request,
    copyFeedback,
    setChallengeRating: updateChallengeRating,
    setGroup,
    setReplaceWithObjects,
    setReplacementPercentage,
    setConvertRemainingValue,
    setConversionPercentage,
    handleSubmit,
    handleCopyOutput,
    dismissCopyFeedback,
  }
}
