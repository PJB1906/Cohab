import { useNavigate } from 'react-router-dom'
import { OnboardingHeader } from '@/components/OnboardingHeader'
import { PageTransition } from '@/components/motion/PageTransition'
import { useOnboarding } from './OnboardingContext'
import { OPTIONAL_TIER2_QUESTIONS, INTEREST_TAGS, LIFESTYLE_NOTES_PROMPT } from '@/data/questionnaire'
import { ChipPill } from '@/components/OptionPill'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'

const TOTAL_OPTIONAL = OPTIONAL_TIER2_QUESTIONS.length + 2 // + interests + notes

export function OptionalQuestionnaire() {
  const navigate = useNavigate()
  const { draft, update, editing, complete } = useOnboarding()

  function setOptAnswer(key: string, value: string) {
    const next = { ...draft.optAnswers }
    if (next[key] === value) delete next[key]
    else next[key] = value
    update({ optAnswers: next })
  }

  function toggleInterest(tag: string) {
    update({
      interests: draft.interests.includes(tag)
        ? draft.interests.filter((t) => t !== tag)
        : [...draft.interests, tag],
    })
  }

  function proceed() {
    navigate('/onboarding/weights')
  }

  const doneMain = OPTIONAL_TIER2_QUESTIONS.filter((q) => draft.optAnswers[q.parts[0].key]).length
  const doneOptional = doneMain + (draft.interests.length > 0 ? 1 : 0) + (draft.notes.trim() ? 1 : 0)

  return (
    <>
      <OnboardingHeader back="/onboarding/questionnaire" />
      <PageTransition>
        <main className="mx-auto max-w-[1180px] px-4 sm:px-6 py-5 sm:py-8 grid lg:grid-cols-[285px_minmax(0,1fr)] gap-6 items-start">
          <aside className="lg:sticky lg:top-24">
            <p className="label text-cohab-primary mb-2">Optional questions</p>
            <h1 className="text-[28px] font-extrabold leading-tight">More about you</h1>
            <p className="text-sm leading-relaxed mt-2">Share the routines and interests you want us to consider. Tap a selected answer again to clear it.</p>
            <p className="mt-4 text-sm font-semibold text-cohab-ink" role="status">{doneOptional} of {TOTAL_OPTIONAL} answered</p>
            <div className="h-1.5 mt-2 rounded-full bg-cohab-track overflow-hidden">
              <div className="h-full bg-cohab-primary transition-[width]" style={{ width: `${(doneOptional / TOTAL_OPTIONAL) * 100}%` }} />
            </div>
            {!editing && <button onClick={proceed} className="h-11 text-sm font-bold text-cohab-primary hover:underline">Continue to priorities →</button>}
          </aside>
          <div className="min-w-0 flex flex-col gap-4">
            {OPTIONAL_TIER2_QUESTIONS.map((q, i) => (
              <Card key={q.id} className="p-5 cohab-desktop:p-[26px] rounded-2xl cohab-desktop:rounded-2xl">
                <div className="flex items-baseline gap-2.5 mb-1 cohab-desktop:mb-1">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-cohab-subtle cohab-desktop:tracking-[.06em]">
                    Q{13 + i}
                  </span>
                  <span className="text-[11px] cohab-desktop:text-[11px] text-cohab-subtle-mobile cohab-desktop:text-cohab-placeholder">
                    {q.theme}
                  </span>
                </div>
                <h3 className="text-lg sm:text-xl font-semibold leading-[1.2] cohab-desktop:leading-[1.15] mb-3 cohab-desktop:mb-4">
                  {q.title}
                </h3>
                <div className="flex flex-wrap gap-2 cohab-desktop:gap-[9px]">
                  {q.parts[0].options.map((opt) => (
                    <ChipPill
                      key={opt.value}
                      selected={draft.optAnswers[q.parts[0].key] === opt.value}
                      onClick={() => setOptAnswer(q.parts[0].key, opt.value)}
                    >
                      {opt.label}
                    </ChipPill>
                  ))}
                </div>
              </Card>
            ))}

            <Card className="p-5 cohab-desktop:p-[26px] rounded-2xl">
              <div className="flex items-baseline gap-2.5 mb-1">
                <span className="font-mono text-[10px] uppercase tracking-wider text-cohab-subtle">Q17</span>
                <span className="text-[11px] text-cohab-subtle-mobile cohab-desktop:text-cohab-placeholder">
                  Interests
                </span>
              </div>
              <h3 className="text-lg sm:text-xl font-semibold mb-3 cohab-desktop:mb-4">
                What are you into?
              </h3>
              <div className="flex flex-wrap gap-2">
                {INTEREST_TAGS.map((tag) => (
                  <ChipPill key={tag.value} selected={draft.interests.includes(tag.value)} onClick={() => toggleInterest(tag.value)}>
                    {tag.label}
                  </ChipPill>
                ))}
              </div>
            </Card>

            <Card className="p-5 cohab-desktop:p-[26px] rounded-2xl">
              <div className="flex items-baseline gap-2.5 mb-1">
                <span className="font-mono text-[10px] uppercase tracking-wider text-cohab-subtle">Q18</span>
                <span className="text-[11px] text-cohab-subtle-mobile cohab-desktop:text-cohab-placeholder">
                  Lifestyle
                </span>
              </div>
              <h3 className="text-lg sm:text-xl font-semibold mb-1">A note for your matches</h3>
              <p className="text-[13px] cohab-desktop:text-[13px] text-cohab-muted leading-[1.45] mb-3">
                {LIFESTYLE_NOTES_PROMPT}
              </p>
              <Textarea
                aria-label="A note for your matches"
                rows={4}
                className="text-base min-h-[96px] cohab-desktop:min-h-[110px]"
                placeholder="Second-year MSc, mostly on campus till 7. I cook on weekends and I like a quiet flat on weeknights…"
                value={draft.notes}
                onChange={(e) => update({ notes: e.target.value })}
              />
            </Card>

            {!editing && (
              <div className="sticky bottom-0 py-3 bg-cohab-bg/95 backdrop-blur flex justify-end">
                <Button onClick={proceed} className="w-full sm:w-auto">Continue to priorities</Button>
              </div>
            )}
            {editing && !complete && <Button onClick={() => navigate('/onboarding/questionnaire')}>Finish required questions</Button>}
          </div>
        </main>
      </PageTransition>
    </>
  )
}
