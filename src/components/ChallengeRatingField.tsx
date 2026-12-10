/**
 * Challenge-rating text field with inline validation feedback.
 */

interface ChallengeRatingFieldProps {
  value: string
  error: string
  onChange: (value: string) => void
}

/**
 * Renders the challenge-rating input and its validation message.
 * @param props Current value, validation error, and change handler.
 * @returns The challenge-rating field group.
 */
export function ChallengeRatingField({ value, error, onChange }: ChallengeRatingFieldProps) {
  return (
    <div className="field-group">
      <label className="field-label" htmlFor="challenge-rating">
        Challenge rating
        <span className="field-hint">CR</span>
      </label>
      <input
        id="challenge-rating"
        className="select-control"
        type="text"
        inputMode="text"
        autoComplete="off"
        placeholder="0-30, 1/8, 1/4, 1/2"
        title="Enter a whole number from 0 to 30, or 1/8, 1/4, 1/2, 0.125, 0.25, or 0.5."
        aria-invalid={Boolean(error)}
        aria-describedby={error ? 'challenge-rating-error' : undefined}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      {error && (
        <p id="challenge-rating-error" className="error-message" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
