/**
 * Value conversions applied after the raw treasure roll: swapping coin value
 * for themed objects and splitting the remainder into smaller denominations.
 */

import { ANY_THEME, conversionDenominations } from '../constants'
import type { CoinConversion, ObjectReplacement, SelectedObject, ValuableObject } from '../types'

/**
 * Replaces part of a GP-equivalent treasure value with themed objects.
 * @param totalGoldValue Total currency value in GP.
 * @param percentage Percentage to target for replacement.
 * @param theme Selected object theme.
 * @param objects Available valuables.
 * @returns Selected objects and the remaining coin value.
 */
export function substituteObjects(
  totalGoldValue: number,
  percentage: number,
  theme: string,
  objects: ValuableObject[],
): ObjectReplacement {
  const totalCents = Math.round(totalGoldValue * 100)
  const targetCents = Math.round(totalCents * percentage / 100)
  const candidates = objects
    .filter((object) => theme === ANY_THEME || object.themes.includes(theme))
    .map((object) => ({ object, valueCents: Math.round(object.value * 100) }))
    .filter(({ valueCents }) => valueCents > 0)
  const selectedObjects = new Map<string, SelectedObject>()
  let remainingTargetCents = targetCents

  while (remainingTargetCents > 0) {
    const affordable = candidates.filter(({ valueCents }) => valueCents < remainingTargetCents)

    if (affordable.length === 0) {
      break
    }

    const selected = affordable[Math.floor(Math.random() * affordable.length)]
    const key = `${selected.object.name}:${selected.valueCents}`
    const existing = selectedObjects.get(key)

    if (existing) {
      existing.count += 1
    } else {
      selectedObjects.set(key, { object: selected.object, count: 1 })
    }

    remainingTargetCents -= selected.valueCents
  }

  const replacedCents = targetCents - remainingTargetCents

  return {
    percentage,
    targetValue: targetCents / 100,
    replacedValue: replacedCents / 100,
    remainingGoldValue: (totalCents - replacedCents) / 100,
    selectedObjects: [...selectedObjects.values()],
  }
}

/**
 * Converts a random portion of a GP-equivalent balance into PP, SP, then CP.
 * @param totalGoldValue Total balance in GP.
 * @param percentage Percentage of the balance to target for conversion.
 * @returns Converted coin counts and the value remaining in GP.
 */
export function convertRemainingCoins(
  totalGoldValue: number,
  percentage: number,
): CoinConversion {
  const totalCopper = Math.round(totalGoldValue * 100)
  const targetCopper = Math.round(totalCopper * percentage / 100)
  let remainingTargetCopper = targetCopper
  const coins: CoinConversion['coins'] = { PP: 0, SP: 0, CP: 0 }

  for (const { denomination, copperValue } of conversionDenominations) {
    const maximumCoins = Math.floor(remainingTargetCopper / copperValue)
    const coinCount = maximumCoins > 0
      ? Math.floor(Math.random() * maximumCoins) + 1
      : 0

    coins[denomination] = coinCount
    remainingTargetCopper -= coinCount * copperValue
  }

  const convertedCopper = targetCopper - remainingTargetCopper

  return {
    percentage,
    targetValue: targetCopper / 100,
    convertedValue: convertedCopper / 100,
    remainingGoldValue: (totalCopper - convertedCopper) / 100,
    coins,
  }
}
