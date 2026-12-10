/**
 * Coin-conversion summary for a generated treasure request.
 */

import { formatCoinPurse, formatCoinValue } from '../services/lootFormatter'
import type { CoinConversion } from '../types'

interface CoinConversionResultProps {
  conversion: CoinConversion
}

/**
 * Lists the conversion limit, converted coins, and unconverted value.
 * @param props Conversion details.
 * @returns The coin-conversion result block.
 */
export function CoinConversionResult({ conversion }: CoinConversionResultProps) {
  return (
    <div className="object-replacement-result">
      <p className="object-replacement-result-heading">
        CONVERSION LIMIT {conversion.percentage}% ·
        {' '}{formatCoinValue(conversion.targetValue)} TARGET
      </p>
      <p className="object-replacement-total">
        <span>Converted value</span>
        <strong>{formatCoinValue(conversion.convertedValue)}</strong>
      </p>
      <p className="object-replacement-total">
        <span>Converted coins</span>
        <strong>{formatCoinPurse(0, conversion.coins)}</strong>
      </p>
      <p className="object-replacement-total">
        <span>Unconverted value</span>
        <strong>{formatCoinValue(conversion.remainingGoldValue)}</strong>
      </p>
    </div>
  )
}
