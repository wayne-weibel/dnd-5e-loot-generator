/**
 * Treasure-theme dropdown backed by the schema-defined theme options.
 */

import { ANY_THEME } from '../constants'

interface ThemeFieldProps {
  value: string
  themes: string[]
  disabled: boolean
  onChange: (theme: string) => void
}

/**
 * Renders the theme select, including the "Any" option.
 * @param props Selected theme, available themes, disabled state, and change handler.
 * @returns The theme field group.
 */
export function ThemeField({ value, themes, disabled, onChange }: ThemeFieldProps) {
  return (
    <div className="field-group">
      <label className="field-label" htmlFor="theme">
        Treasure theme
      </label>
      <select
        id="theme"
        className="select-control"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        required
      >
        <option value={ANY_THEME}>Any</option>
        {themes.map((theme) => (
          <option key={theme} value={theme}>
            {theme.charAt(0).toUpperCase() + theme.slice(1)}
          </option>
        ))}
      </select>
    </div>
  )
}
