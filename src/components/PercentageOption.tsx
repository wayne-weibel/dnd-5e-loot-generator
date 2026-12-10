/**
 * Shared checkbox-plus-percentage-slider block.
 *
 * The object-replacement and coin-conversion settings use the same markup, so
 * both render through this single component.
 */

import type { ReactNode } from 'react'

interface PercentageOptionProps {
  id: string
  label: string
  hint: ReactNode
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  checkboxDisabled?: boolean
  sliderLabel: string
  percentage: number
  onPercentageChange: (percentage: number) => void
  sliderDisabled?: boolean
  error?: string
}

/**
 * Renders a toggle, its hint, and the percentage slider it controls.
 * @param props Toggle text, hint, checked state, slider settings, and error.
 * @returns The object-substitution block.
 */
export function PercentageOption({
  id,
  label,
  hint,
  checked,
  onCheckedChange,
  checkboxDisabled,
  sliderLabel,
  percentage,
  onPercentageChange,
  sliderDisabled,
  error,
}: PercentageOptionProps) {
  return (
    <div className="object-substitution">
      <label className="object-checkbox">
        <input
          type="checkbox"
          checked={checked}
          disabled={checkboxDisabled}
          onChange={(event) => onCheckedChange(event.target.checked)}
        />
        <span>{label}</span>
      </label>
      <p className="object-substitution-hint">{hint}</p>
      <label className="object-slider-label" htmlFor={id}>
        <span>{sliderLabel}</span>
        <strong>{percentage}%</strong>
      </label>
      <input
        id={id}
        className="percentage-slider"
        type="range"
        min="0"
        max="100"
        step="1"
        value={percentage}
        disabled={sliderDisabled}
        onChange={(event) => onPercentageChange(Number(event.target.value))}
      />
      <div className="slider-endpoints" aria-hidden="true">
        <span>0%</span>
        <span>100%</span>
      </div>
      {error && (
        <p className="error-message" role="alert">{error}</p>
      )}
    </div>
  )
}
