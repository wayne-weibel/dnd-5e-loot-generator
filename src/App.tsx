/**
 * Loot & Lore treasure generator shell.
 *
 * State lives in hooks, data handling lives in services, and every visual
 * section is its own component; this file only composes them.
 */

import './App.css'

import { CopyToast } from './components/CopyToast'
import { FinalOutputCard } from './components/FinalOutputCard'
import { GeneratorForm } from './components/GeneratorForm'
import { IntroHeader } from './components/IntroHeader'
import { PageFooter } from './components/PageFooter'
import { PreviewCard } from './components/PreviewCard'
import { useLootData } from './hooks/useLootData'
import { useTreasureGenerator } from './hooks/useTreasureGenerator'

/**
 * Renders the encounter settings form, loot preview, and final treasure list.
 * @returns The loot configuration interface.
 */
function App() {
  const data = useLootData()
  const generator = useTreasureGenerator({
    items: data.items,
    spells: data.spells,
    objects: data.objects,
    selectedTheme: data.selectedTheme,
  })
  const generateDisabled = data.isLoading
    || data.themes.length === 0
    || data.items.length === 0
    || Boolean(data.loadError)
    || (generator.replaceWithObjects && (data.isObjectsLoading || data.objects.length === 0))

  return (
    <main className="app-shell">
      <IntroHeader />

      <section className="generator" aria-label="Loot generator">
        <GeneratorForm
          data={data}
          generator={generator}
          generateDisabled={generateDisabled}
          onSubmit={generator.handleSubmit}
        />
        <PreviewCard request={generator.request} />
        <FinalOutputCard request={generator.request} onCopy={generator.handleCopyOutput} />
      </section>

      {generator.copyFeedback && (
        <CopyToast
          feedback={generator.copyFeedback}
          onDismiss={generator.dismissCopyFeedback}
        />
      )}

      <PageFooter />
    </main>
  )
}

export default App
