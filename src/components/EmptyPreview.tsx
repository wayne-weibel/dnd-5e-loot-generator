/**
 * Placeholder shown in the preview card before treasure is generated.
 */
export function EmptyPreview() {
  return (
    <div className="empty-preview">
      <span className="sparkle sparkle-one" aria-hidden="true">✦</span>
      <span className="sparkle sparkle-two" aria-hidden="true">✧</span>
      <p className="eyebrow">A FRESH START</p>
      <h2>Your adventure<br />begins here.</h2>
      <p>Choose your encounter details to see your loot results.</p>
    </div>
  )
}
