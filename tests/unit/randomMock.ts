import { vi } from 'vitest'

/**
 * Replaces `Math.random` with a fixed return value for every call.
 * @param value Value returned by each roll, in the `[0, 1)` range.
 * @returns The spy, restored by `vi.restoreAllMocks()`.
 */
export function mockRandom(value: number) {
  return vi.spyOn(Math, 'random').mockReturnValue(value)
}

/**
 * Replaces `Math.random` with a queue of values consumed in call order.
 *
 * Throwing when the queue is empty keeps the expected number of rolls explicit,
 * so a test fails loudly if the implementation starts rolling more often.
 * @param values Values returned by successive calls, each in the `[0, 1)` range.
 * @returns The spy, restored by `vi.restoreAllMocks()`.
 */
export function mockRandomSequence(values: number[]) {
  const queue = [...values]

  return vi.spyOn(Math, 'random').mockImplementation(() => {
    const next = queue.shift()

    if (next === undefined) {
      throw new Error('mockRandomSequence ran out of queued values.')
    }

    return next
  })
}
