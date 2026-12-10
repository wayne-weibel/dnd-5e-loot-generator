/**
 * Generated treasure summary: headline amount, encounter line, roll details,
 * magic items, object replacement, and coin conversion.
 */

import { ANY_THEME } from '../constants'
import {
  formatCoinPurse,
  formatCoinValue,
  formatGold,
} from '../services/lootFormatter'
import type { LootRequest } from '../types'
import { CoinConversionResult } from './CoinConversionResult'
import { MagicItemResults } from './MagicItemResults'
import { ObjectReplacementResult } from './ObjectReplacementResult'

interface RequestSummaryProps {
  request: LootRequest
}

/**
 * Renders every section of the generated loot preview.
 * @param props Generated loot request.
 * @returns The request summary markup.
 */
export function RequestSummary({ request }: RequestSummaryProps) {
  return (
    <div className="request-summary">
      <p className="eyebrow">{request.group === 'individual' ? 'INDIVIDUAL TREASURE' : 'TREASURE HOARD'}</p>
      <h2>
        {request.coinConversion
          ? formatCoinPurse(
            request.coinConversion.remainingGoldValue,
            request.coinConversion.coins,
          )
          : request.objectReplacement
          ? formatCoinValue(request.objectReplacement.remainingGoldValue)
          : request.treasure.kind === 'individual'
            ? `${formatGold(request.treasure.amount)} ${request.treasure.denomination}`
            : `${formatGold(request.treasure.currency.amount)} ${request.treasure.currency.denomination}`}
      </h2>
      <p>
        <strong>CR {request.challengeRatingLabel}</strong>
        <span className="summary-divider">·</span>
        <strong>{request.theme === ANY_THEME ? 'Any' : request.theme}</strong>
        <span className="summary-divider">·</span>
        <strong>{request.group}</strong>
      </p>
      {request.treasure.kind === 'individual' ? (
        <div className="treasure-roll">
          <span>
            <span className="dice-expression">{request.treasure.diceExpression}</span>
            <span className="dice-outcome">
              ({request.treasure.rolls.join(' + ')})
              {request.treasure.multiplier > 1 && ` × ${request.treasure.multiplier}`}
            </span>
          </span>
          <strong>
            {request.treasure.amount} {request.treasure.denomination}
          </strong>
        </div>
      ) : (
        <div className="hoard-details">
          <div className="treasure-roll">
            <span>
              <span className="dice-expression">{request.treasure.currency.diceExpression}</span>
              <span className="dice-outcome">
                ({request.treasure.currency.rolls.join(' + ')})
                {' × '}
                {request.treasure.currency.multiplier}
              </span>
            </span>
            <strong>
              {new Intl.NumberFormat().format(request.treasure.currency.amount)} GP
            </strong>
          </div>
        </div>
      )}
      <MagicItemResults treasure={request.treasure} theme={request.theme} />
      {request.objectReplacement && (
        <ObjectReplacementResult
          replacement={request.objectReplacement}
          hasCoinConversion={Boolean(request.coinConversion)}
        />
      )}
      {request.coinConversion && (
        <CoinConversionResult conversion={request.coinConversion} />
      )}
    </div>
  )
}
