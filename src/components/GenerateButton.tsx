/**
 * Primary submit button for the generator form.
 */

interface GenerateButtonProps {
  disabled: boolean
}

/**
 * Renders the generate-treasure submit button.
 * @param props Whether generation is currently unavailable.
 * @returns The generate button.
 */
export function GenerateButton({ disabled }: GenerateButtonProps) {
  return (
    <button className="generate-button" type="submit" disabled={disabled}>
      <span>Generate treasure</span>
      <span aria-hidden="true">↗</span>
    </button>
  )
}
