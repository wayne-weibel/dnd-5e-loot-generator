/**
 * Final, copyable treasure list built from the generated request.
 */

import { objectCategoryLabels } from '../constants'
import { getCleanTreasureOutput } from '../services/cleanOutput'
import { formatRarity, groupCleanOutputObjects } from '../services/lootFormatter'
import { ItemTooltip } from './ItemTooltip'
import type { LootRequest } from '../types'

interface FinalOutputCardProps {
  request: LootRequest | null
  onCopy: () => void
}

/**
 * Renders the grouped final treasure list and its copy button.
 * @param props The generated request, or null before generation, and the copy handler.
 * @returns The final-output card.
 */
export function FinalOutputCard({ request, onCopy }: FinalOutputCardProps) {
  const cleanOutput = request ? getCleanTreasureOutput(request) : null

  return (
    <section className="final-output-card" aria-labelledby="final-output-title">
      <div className="final-output-header">
        <div>
          <p className="eyebrow">READY TO USE</p>
          <h2 id="final-output-title">Final treasure list</h2>
        </div>
        <button
          className="final-output-copy"
          type="button"
          aria-label="Copy treasure list"
          title="Copy list"
          disabled={!request}
          onClick={onCopy}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="8" y="8" width="12" height="12" rx="2" />
            <path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" />
          </svg>
        </button>
      </div>
      {cleanOutput ? (
        <div className="final-output-text">
          <section className="final-output-group" aria-labelledby="final-coins-title">
            <h3 id="final-coins-title">Coins</h3>
            <ul>
              {cleanOutput.coins.map((coin) => (
                <li key={coin}>{coin}</li>
              ))}
            </ul>
          </section>
          <section className="final-output-group" aria-labelledby="final-items-title">
            <h3 id="final-items-title">Magic items</h3>
            {cleanOutput.magicItems.length > 0 ? (
              <ul>
                {cleanOutput.magicItems.map(({ name, rarity, count, link, description, tooltip }) => (
                  <li key={`${name}:${rarity}:${link ?? ''}:${description ?? ''}`}>
                    {count > 1 && <>{count} × </>}
                    {tooltip ? (
                      <ItemTooltip name={name} description={tooltip} link={link} />
                    ) : link ? (
                      <a href={link} target="_blank" rel="noreferrer">{name}</a>
                    ) : (
                      name
                    )}
                    {' '}({formatRarity(rarity)})
                    {description && (
                      <span className="final-output-item-description">{description}</span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p>None</p>
            )}
          </section>
          {cleanOutput.objects.length > 0 ? (
            groupCleanOutputObjects(cleanOutput.objects).map(({ category, objects }) => (
              <section
                className="final-output-group"
                aria-labelledby={`final-${category}-title`}
                key={category}
              >
                <h3 id={`final-${category}-title`}>
                  {objectCategoryLabels[category] ?? category}
                </h3>
                <ul>
                  {objects.map(({ name, count, value, tooltip }) => (
                    <li key={`${name}:${count}:${value}`}>
                      {count > 1 && <>{count} × </>}
                      {tooltip ? <ItemTooltip name={name} description={tooltip} /> : name} ({value})
                    </li>
                  ))}
                </ul>
              </section>
            ))
          ) : (
            <section className="final-output-group" aria-labelledby="final-objects-title">
              <h3 id="final-objects-title">Objects</h3>
              <p>None</p>
            </section>
          )}
        </div>
      ) : (
        <p className="final-output-empty">
          Generate treasure to see a clean, copyable list of coins, magic items, and objects.
        </p>
      )}
    </section>
  )
}
