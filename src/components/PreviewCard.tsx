/**
 * Preview card that holds the generated loot summary or the empty state.
 */

import type { LootRequest } from '../types'
import { EmptyPreview } from './EmptyPreview'
import { RequestSummary } from './RequestSummary'

interface PreviewCardProps {
  request: LootRequest | null
}

/**
 * Renders the live loot preview aside.
 * @param props The generated request, or null before generation.
 * @returns The preview card.
 */
export function PreviewCard({ request }: PreviewCardProps) {
  return (
    <aside className="preview-card" aria-live="polite">
      <div className="preview-topline">
        <span className="preview-icon" aria-hidden="true">✧</span>
        <span className="eyebrow">YOUR LOOT</span>
      </div>
      {request ? <RequestSummary request={request} /> : <EmptyPreview />}
      <div className="preview-footer">
      </div>
    </aside>
  )
}
