import { useState } from 'react'
import { Link } from 'react-router-dom'
import { OnboardingHeader } from '@/components/OnboardingHeader'
import { PageTransition } from '@/components/motion/PageTransition'
import { useOnboarding } from './OnboardingContext'
import { profilePriorities } from '@/data/questionnaire'
import { WeightTile } from '@/components/WeightTile'
import { Button } from '@/components/ui/button'

export function ImportanceWeights() {
  const { draft, update, editing, saving, save, complete } = useOnboarding()
  const selected = draft.importantAttributes
  const [choices] = useState(() => profilePriorities(selected))
  const count = selected.length

  function toggle(id: string) {
    if (selected.includes(id)) update({ importantAttributes: selected.filter(x => x !== id) })
    else if (count < 3) update({ importantAttributes: [...selected, id] })
  }

  return (
    <>
      <OnboardingHeader back="/onboarding/optional" />
      <PageTransition>
        <main className="mx-auto max-w-[1180px] px-4 sm:px-6 pt-5 sm:pt-8">
          <p className="label text-cohab-primary mb-2">Match priorities</p>
          <h1 className="text-[28px] sm:text-[36px] leading-tight font-extrabold">What matters most to you?</h1>
          <p className="mt-2 text-[15px] max-w-[62ch]">Pick up to three things to give them more weight in your matches. Leave everything unchecked to use the defaults.</p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3 mt-6">
            {choices.map(tile => (
              <WeightTile
                key={tile.id}
                title={tile.title}
                sub={tile.sub}
                selected={selected.includes(tile.id)}
                disabled={saving || (count >= 3 && !selected.includes(tile.id))}
                onClick={() => toggle(tile.id)}
              />
            ))}
          </div>
          <div className="sticky bottom-0 bg-cohab-bg/95 backdrop-blur mt-4 py-3 pb-[calc(14px+env(safe-area-inset-bottom))] border-t border-cohab-border">
            {!complete ? (
              <Link to="/onboarding/questionnaire" className="text-sm font-bold text-cohab-primary underline">Finish required questions before saving</Link>
            ) : (
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                <p role="status" className="text-sm font-semibold text-cohab-ink">{count} of 3 selected</p>
                <button className="min-h-10 text-sm font-semibold text-cohab-primary disabled:text-cohab-subtle enabled:hover:underline"
                  disabled={saving || !count} onClick={() => update({ importantAttributes: [] })}>Use defaults</button>
                {!editing && <Button className="w-full sm:w-auto sm:ml-auto" onClick={save} disabled={saving}>
                  {saving ? 'Saving…' : 'Save and see matches'}
                </Button>}
              </div>
            )}
            {count >= 3 && <p className="mt-1 text-xs text-cohab-muted">Uncheck one to choose another.</p>}
          </div>
        </main>
      </PageTransition>
    </>
  )
}
