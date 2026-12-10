/**
 * Magic-item rolls shared by individual and horde treasure previews.
 */

import { ANY_THEME } from '../constants'
import { formatRarity } from '../services/lootFormatter'
import type { ItemCountResult } from '../types'

interface MagicItemResultsProps {
  treasure: ItemCountResult
  theme: string
}

/**
 * Displays the rolled item count and each rolled magic item.
 * @param props Treasure item rolls and the selected theme.
 * @returns A count summary and the rolled item list.
 */
export function MagicItemResults({ treasure, theme }: MagicItemResultsProps) {
  return (
    <>
      <div className="hoard-items-heading">
        <span className="eyebrow">MAGIC ITEMS</span>
        <span>
          {treasure.itemCountExpression}: {treasure.itemCountRoll}
          {treasure.itemCountExpression.endsWith('- 1') && ' - 1'}
          {' = '}
          {treasure.itemCount}
        </span>
      </div>
      {treasure.itemCount === 0 ? (
        <p className="no-items-message">No magic items rolled.</p>
      ) : (
        <ul className="hoard-item-list">
          {treasure.itemRolls.map((roll, index) => (
            <li
              className={`hoard-item ${roll.item ? '' : 'is-skipped'}`}
              key={`${roll.rarityRoll}-${index}`}
            >
              <span className="item-rarity">
                d100 {roll.rarityRoll} · {formatRarity(roll.rarity)}
              </span>
              {roll.item ? (
                roll.item.link ? (
                  <a
                    className="item-name"
                    href={roll.item.link}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {roll.item.name}
                  </a>
                ) : (
                  <span className="item-name">{roll.item.name}</span>
                )
              ) : (
                <span className="item-name">
                  No {formatRarity(roll.rarity)}{' '}
                  {theme === ANY_THEME ? '' : `${theme} `}
                  item available; skipped.
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {treasure.itemRolls.some(({ item }) => item === null) && (
        <p className="preview-note">
          Unavailable rarity results were skipped because no matching item was available.
        </p>
      )}
    </>
  )
}
