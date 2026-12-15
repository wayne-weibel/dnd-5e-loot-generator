/**
 * Desktop-only hover/focus tooltip for treasure names.
 */

import { useId } from 'react'

interface ItemTooltipProps {
  /** Visible item or object name. */
  name: string
  /** Tooltip text shown on hover/focus on desktop. */
  description: string
  /** Optional external link for the item name. */
  link?: string
}

/**
 * Renders a name trigger with a custom tooltip bubble.
 *
 * The tooltip appears immediately on hover or keyboard focus. It is hidden on
 * mobile/tablet widths by CSS, and no native `title` attribute is used.
 *
 * @param props Name, tooltip description, and optional link.
 * @returns A focusable name trigger with an associated tooltip.
 */
export function ItemTooltip({ name, description, link }: ItemTooltipProps) {
  const id = useId()

  return (
    <span className="loot-tooltip">
      {link ? (
        <a
          href={link}
          target="_blank"
          rel="noreferrer"
          aria-describedby={id}
          className="loot-tooltip-trigger"
        >
          {name}
        </a>
      ) : (
        <span tabIndex={0} aria-describedby={id} className="loot-tooltip-trigger">
          {name}
        </span>
      )}
      <span id={id} role="tooltip" className="loot-tooltip-bubble">
        {description}
      </span>
    </span>
  )
}
