/**
 * Individual-versus-horde loot selection with per-option subtext.
 */

import type { LootGroup } from '../types'

interface LootGroupFieldProps {
  group: LootGroup
  onChange: (group: LootGroup) => void
}

/**
 * Renders the loot-group radio cards and the matching description.
 * @param props Selected group and change handler.
 * @returns The loot-group fieldset.
 */
export function LootGroupField({ group, onChange }: LootGroupFieldProps) {
  return (
    <fieldset className="group-options">
      <legend className="field-label">Loot for</legend>
      <div className="radio-options">
        <label className={`radio-card ${group === 'individual' ? 'is-selected' : ''}`}>
          <input
            type="radio"
            name="loot-group"
            value="individual"
            checked={group === 'individual'}
            onChange={() => onChange('individual')}
          />
          <span className="radio-icon" aria-hidden="true">♙</span>
          <span>
            <strong>Individual</strong>
          </span>
        </label>
        <label className={`radio-card ${group === 'horde' ? 'is-selected' : ''}`}>
          <input
            type="radio"
            name="loot-group"
            value="horde"
            checked={group === 'horde'}
            onChange={() => onChange('horde')}
          />
          <span className="radio-icon" aria-hidden="true">♟</span>
          <span>
            <strong>Horde</strong>
          </span>
        </label>
      </div>
      <p className="loot-type-subtext">
        {group === 'individual'
          ? 'Loot for a single creature or a small group.'
          : 'Accumulated wealth from a large group or a powerful creature that hoards valuables.'}
      </p>
    </fieldset>
  )
}
