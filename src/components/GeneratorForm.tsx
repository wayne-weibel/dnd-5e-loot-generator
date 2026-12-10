/**
 * Encounter settings form: challenge rating, theme, loot group, conversion
 * options, and the generate button.
 */

import type { SubmitEvent } from 'react'

import { ANY_THEME } from '../constants'
import type { LootDataState } from '../hooks/useLootData'
import type { TreasureGeneratorState } from '../hooks/useTreasureGenerator'
import { ChallengeRatingField } from './ChallengeRatingField'
import { GenerateButton } from './GenerateButton'
import { LootGroupField } from './LootGroupField'
import { PercentageOption } from './PercentageOption'
import { ThemeField } from './ThemeField'

interface GeneratorFormProps {
  data: LootDataState
  generator: TreasureGeneratorState
  generateDisabled: boolean
  onSubmit: (event: SubmitEvent<HTMLFormElement>) => void
}

/**
 * Renders the loot configuration controls.
 * @param props Loaded data, form state, disabled state, and submit handler.
 * @returns The controls card form.
 */
export function GeneratorForm({
  data,
  generator,
  generateDisabled,
  onSubmit,
}: GeneratorFormProps) {
  return (
    <form className="controls-card" onSubmit={onSubmit}>
      <div className="card-heading">
        <span className="step-number">✦</span>
        <div>
          <p className="eyebrow">ADVENTURE AWAITS</p>
          <h2>Build your encounter</h2>
        </div>
      </div>

      <div className="field-row">
        <ChallengeRatingField
          value={generator.challengeRating}
          error={generator.challengeRatingError}
          onChange={generator.setChallengeRating}
        />

        <ThemeField
          value={data.selectedTheme}
          themes={data.themes}
          disabled={data.isLoading || data.themes.length === 0 || Boolean(data.loadError)}
          onChange={data.setSelectedTheme}
        />
      </div>
      {data.loadError && <p className="error-message" role="alert">{data.loadError}</p>}

      <LootGroupField group={generator.group} onChange={generator.setGroup} />

      <PercentageOption
        id="replacement-percentage"
        label="Replace part of the coin value with themed objects"
        hint={
          <>
            Selected objects will match
            {' '}
            {data.selectedTheme === ANY_THEME ? 'any theme' : 'the treasure theme'}.
          </>
        }
        checked={generator.replaceWithObjects}
        onCheckedChange={generator.setReplaceWithObjects}
        checkboxDisabled={data.isObjectsLoading || Boolean(data.objectsLoadError)}
        sliderLabel="Value to replace"
        percentage={generator.replacementPercentage}
        onPercentageChange={generator.setReplacementPercentage}
        sliderDisabled={
          !generator.replaceWithObjects
          || data.isObjectsLoading
          || Boolean(data.objectsLoadError)
        }
        error={data.objectsLoadError}
      />

      <PercentageOption
        id="coin-conversion-percentage"
        label="Convert remaining GP to other denominations"
        hint="Randomly converts up to this value, starting with PP, then SP, then CP."
        checked={generator.convertRemainingValue}
        onCheckedChange={generator.setConvertRemainingValue}
        sliderLabel="Maximum value to convert"
        percentage={generator.conversionPercentage}
        onPercentageChange={generator.setConversionPercentage}
        sliderDisabled={!generator.convertRemainingValue}
      />

      <GenerateButton disabled={generateDisabled} />
    </form>
  )
}
