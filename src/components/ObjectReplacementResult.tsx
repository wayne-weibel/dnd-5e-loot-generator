/**
 * Coin-replacement summary for a generated treasure request.
 */

import { formatCoinValue } from '../services/lootFormatter'
import type { ObjectReplacement } from '../types'

interface ObjectReplacementResultProps {
  replacement: ObjectReplacement
  hasCoinConversion: boolean
}

/**
 * Lists the object-replacement target, selected objects, and remaining coins.
 * @param props Replacement details and whether coin conversion follows.
 * @returns The object-replacement result block.
 */
export function ObjectReplacementResult({
  replacement,
  hasCoinConversion,
}: ObjectReplacementResultProps) {
  return (
    <div className="object-replacement-result">
      <p className="object-replacement-result-heading">
        OBJECTS REPLACE {replacement.percentage}% ·
        {' '}{formatCoinValue(replacement.targetValue)} TARGET
      </p>
      <p className="object-replacement-total">
        <span>Objects selected</span>
        <strong>{formatCoinValue(replacement.replacedValue)}</strong>
      </p>
      <p className="object-replacement-total">
        <span>{hasCoinConversion ? 'Coins before conversion' : 'Coins remaining'}</span>
        <strong>{formatCoinValue(replacement.remainingGoldValue)}</strong>
      </p>
      {replacement.selectedObjects.length > 0 ? (
        <ul className="selected-object-list">
          {replacement.selectedObjects.map(({ object, count }) => (
            <li key={`${object.name}-${object.value}`}>
              <span>
                {count > 1 && <strong>{count} × </strong>}
                {object.name}
              </span>
              <span>{formatCoinValue(object.value * count)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="no-items-message">
          {replacement.targetValue === 0
            ? 'Replacement is set to 0%; all value remains in coins.'
            : 'No objects fit the replacement target; all value remains in coins.'}
        </p>
      )}
      {replacement.replacedValue < replacement.targetValue && (
        <p className="object-replacement-note">
          The unfilled target value remains in coins.
        </p>
      )}
      <p className="object-replacement-note">
        Object values use GP; PP is converted at 1 PP = 10 GP.
      </p>
    </div>
  )
}
