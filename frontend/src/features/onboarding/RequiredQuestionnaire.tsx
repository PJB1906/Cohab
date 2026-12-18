import { useRef, useState } from 'react'
import { OnboardingHeader } from '@/components/OnboardingHeader'
import { StepTransition } from '@/components/motion/StepTransition'
import { useNavigate } from 'react-router-dom'
import { useOnboarding } from './OnboardingContext'
import { REQUIRED_QUESTIONS, type Question } from '@/data/questionnaire'
import { OptionRadio } from '@/components/OptionRadio'
import { ChipPill } from '@/components/OptionPill'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Check, ChevronDown, ChevronRight } from 'lucide-react'
import { useSession } from '@/hooks/useSession'
import { cn } from '@/lib/utils'
import type { GenderPreference } from '@/api/types'

const GENDER_PREFS: { value: GenderPreference; label: string }[] = [
  { value: 'female', label: 'Female roommate' },
  { value: 'male', label: 'Male roommate' },
  { value: 'any', label: 'No preference' },
]

const shortLabels: Record<string, string> = {
  guest_frequency: 'Your guests',
  guest_tolerance: 'Roommate’s guests',
  payment_reliability: 'Rent and bills',
  cost_split_preference: 'Splitting costs',
  smoking_behaviour: 'Smoking and alcohol',
}
const sections = ['Budget & move-in', 'Household needs', ...REQUIRED_QUESTIONS.map(q => shortLabels[q.parts[0].key] ?? q.theme)]

export function RequiredQuestionnaire() {
  const navigate = useNavigate()
  const { data: user } = useSession()
  const { draft, update, budgetValid, complete, editing, save, saving, changed } = useOnboarding()
  const [index, setIndex] = useState(0)
  const heading = useRef<HTMLHeadingElement>(null)
  const question = REQUIRED_QUESTIONS[index - 2]
  const isLast = index === sections.length - 1
  const done = [
    budgetValid && Boolean(draft.moveInDate),
    true, // The household controls all have explicit defaults.
    ...REQUIRED_QUESTIONS.map(q => q.parts.every(p => Boolean(draft.answers[p.key]))),
  ]
  const answered = done.slice(2).filter(Boolean).length
  const firstMissing = done.indexOf(false)
  const canAdvance = done[index] && !saving
  const title = question?.title ?? (index === 0 ? 'Budget and move-in' : 'Household needs')
  const [attempted, setAttempted] = useState(false)

  function goTo(next: number) {
    setAttempted(false)
    setIndex(next)
    window.scrollTo({ top: 0, behavior: 'instant' })
    heading.current?.focus({ preventScroll: true })
  }

  function next() {
    if (!canAdvance) return setAttempted(true)
    if (!isLast) return goTo(index + 1)
    if (!complete) return goTo(firstMissing)
    if (!editing) return navigate('/onboarding/optional')
    if (changed) save()
    else navigate('/profile')
  }

  function setAnswer(key: string, value: string) {
    update({ answers: { ...draft.answers, [key]: value } })
  }

  function renderQuestionBody(q: Question) {
    return (
      <div className="flex flex-col gap-5 cohab-desktop:gap-6">
        {q.parts.map((part) => (
          <div key={part.key}>
            {part.label && (
              <span className="block mb-2 text-[13px] font-medium text-cohab-muted-mobile cohab-desktop:font-semibold cohab-desktop:text-cohab-ink/80">
                {part.label}
              </span>
            )}
            <div className="flex flex-col gap-2 cohab-desktop:gap-[9px] cohab-desktop:max-w-[640px]">
              {part.options.map((opt) => (
                <OptionRadio
                  key={opt.value}
                  selected={draft.answers[part.key] === opt.value}
                  onClick={() => setAnswer(part.key, opt.value)}
                >
                  {opt.label}
                </OptionRadio>
              ))}
            </div>
          </div>
        ))}
      </div>
    )
  }

  return (
    <>
      <OnboardingHeader back={user?.seeker_type === 'has_place' ? '/onboarding/listing' : undefined} />
      <main className="max-w-[1180px] mx-auto px-3 sm:px-6 py-4 sm:py-7 grid lg:grid-cols-[260px_minmax(0,1fr)] gap-5 items-start">
        <aside className="hidden lg:block sticky top-20 max-h-[calc(100dvh-100px)] overflow-y-auto surface rounded-[22px] p-4">
          <h2 className="text-lg font-bold">Your preferences</h2>
          <p className="text-sm text-cohab-muted mt-1 mb-3">{answered} of {REQUIRED_QUESTIONS.length} questions answered</p>
          {sections.map((name, i) => (
            <button key={i} type="button" aria-current={index === i ? 'step' : undefined} onClick={() => goTo(i)}
              className={cn('flex items-center w-full gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold text-left cursor-pointer',
                index === i ? 'bg-cohab-tint text-cohab-primary' : 'hover:bg-cohab-row-tint')}>
              <span className="w-5 text-xs tabular-nums">{i < 2 ? '•' : i - 1}</span>{name}
              {done[i] && (editing || i !== 1) && <Check aria-hidden className="size-4 ml-auto text-cohab-good" />}
            </button>
          ))}
        </aside>
        <div className="min-w-0 w-full max-w-3xl mx-auto">
          <div className="flex items-center gap-2 justify-between mb-3 lg:hidden">
            <label className="relative min-w-0">
              <select aria-label="Jump to section" className="max-w-full truncate appearance-none rounded-xl bg-cohab-card border border-cohab-border pl-3 pr-8 h-11 font-semibold text-sm text-cohab-ink"
                value={index} onChange={e => goTo(Number(e.target.value))}>
                {sections.map((name, i) => <option key={i} value={i}>{i < 2 ? name : `${i - 1}. ${name}`}</option>)}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2 top-3.5 size-4" aria-hidden />
            </label>
            <span className="shrink-0 text-xs font-semibold">{answered}/{REQUIRED_QUESTIONS.length} answered</span>
          </div>
          <section className="surface rounded-[22px] overflow-hidden">
            <div className="h-1.5 bg-cohab-track">
              <div className="h-full bg-cohab-primary transition-[width]" style={{ width: `${100 * (index + 1) / sections.length}%` }} />
            </div>
            <div className="px-4 py-5 sm:p-8">
              <p className="label text-cohab-primary mb-2">{question ? `Question ${index - 1} of ${REQUIRED_QUESTIONS.length}` : 'Required preferences'}</p>
              <h1 ref={heading} tabIndex={-1} className="text-[24px] sm:text-[30px] leading-tight font-extrabold focus-visible:outline-none!">{title}</h1>
              {question?.sub && <p className="text-sm leading-relaxed mt-2">{question.sub}</p>}
              {index === 0 && <p className="text-sm mt-2">{user?.seeker_type === 'has_place' ? 'Your listing sets the rent used for matching. Check your budget and when you want a roommate to move in.' : 'Set your monthly rent range per person in ' + draft.city + '.'}</p>}
              {index === 1 && <p className="text-sm mt-2">Check these preferences before continuing. Leave allergy fields blank if none apply.</p>}
              <StepTransition step={String(index)} className="mt-5">
                {index === 0 && (
                  <>
                  <div className="grid grid-cols-2 gap-3 mb-5">
                    <div>
                      <Label htmlFor="budget-min">Minimum (₹)</Label>
                      <Input
                        id="budget-min"
                        className="text-base"
                        type="number" inputMode="numeric"
                        min={1}
                        required
                        value={draft.budgetMin}
                        onChange={(e) => update({ budgetMin: e.target.value })}
                      />
                    </div>
                    <div>
                      <Label htmlFor="budget-max">Maximum (₹)</Label>
                      <Input
                        id="budget-max"
                        className="text-base"
                        type="number" inputMode="numeric"
                        min={1}
                        required
                        value={draft.budgetMax}
                        onChange={(e) => update({ budgetMax: e.target.value })}
                      />
                    </div>
                    <div className="col-span-2">
                      <Label htmlFor="move-in">Move-in date</Label>
                      <Input
                        id="move-in"
                        className="text-base min-w-0"
                        type="date"
                        required
                        value={draft.moveInDate}
                        onChange={(e) => update({ moveInDate: e.target.value })}
                      />
                    </div>
                  </div>

                  <Label className="text-sm">Roommate gender preference</Label>
                  <div className="flex flex-wrap gap-2 mb-4">
                    {GENDER_PREFS.map((g) => (
                      <ChipPill
                        key={g.value}
                        selected={draft.genderPreference === g.value}
                        onClick={() => update({ genderPreference: g.value })}
                      >
                        {g.label}
                      </ChipPill>
                    ))}
                  </div>

                  </>
                )}
                {index === 1 && (
                  <>
                  <Label className="text-sm">Do you have a pet?</Label>
                  <div className="flex flex-wrap gap-2 mb-4">
                    <ChipPill selected={!draft.hasPet} onClick={() => update({ hasPet: false })}>
                      No
                    </ChipPill>
                    <ChipPill selected={draft.hasPet} onClick={() => update({ hasPet: true })}>
                      Yes
                    </ChipPill>
                  </div>

                  <Label className="text-sm">Comfort with a roommate's pets</Label>
                  <div className="flex flex-wrap gap-2 mb-4">
                    <ChipPill
                      selected={draft.petTolerance === 'comfortable'}
                      onClick={() => update({ petTolerance: 'comfortable' })}
                    >
                      Comfortable with pets
                    </ChipPill>
                    <ChipPill
                      selected={draft.petTolerance === 'cannot_live_with_pets'}
                      onClick={() => update({ petTolerance: 'cannot_live_with_pets' })}
                    >
                      Can't live with pets
                    </ChipPill>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3 mb-5">
                    <div>
                      <Label htmlFor="allergies">Severe allergies (comma separated)</Label>
                      <Input
                        id="allergies"
                        placeholder="e.g. peanuts, shellfish"
                        value={draft.severeAllergy.join(',')}
                        onChange={(e) =>
                          update({ severeAllergy: e.target.value.split(',') })
                        }
                      />
                    </div>
                    <div>
                      <Label htmlFor="kitchen-allergens">Allergens you cook with (comma separated)</Label>
                      <Input
                        id="kitchen-allergens"
                        placeholder="e.g. peanuts, shellfish"
                        value={draft.kitchenAllergens.join(',')}
                        onChange={(e) =>
                          update({ kitchenAllergens: e.target.value.split(',') })
                        }
                      />
                    </div>
                  </div>

                  <Label className="text-sm">Smoking indoors</Label>
                  <div className="flex flex-wrap gap-2">
                    <ChipPill selected={!draft.smokingDealbreaker} onClick={() => update({ smokingDealbreaker: false })}>
                      Not a deal-breaker for me
                    </ChipPill>
                    <ChipPill selected={draft.smokingDealbreaker} onClick={() => update({ smokingDealbreaker: true })}>
                      Must be smoke-free
                    </ChipPill>
                  </div>
                  </>
                )}
                {question && renderQuestionBody(question)}
              </StepTransition>
            </div>
          </section>
          <div className="sticky bottom-0 z-10 mt-4 py-3 pb-[calc(12px+env(safe-area-inset-bottom))] bg-cohab-bg/95 backdrop-blur">
            {(!canAdvance && attempted || index === 0 && draft.budgetMin && draft.budgetMax && !budgetValid) && (
              <p role="alert" className="text-sm text-cohab-accent mb-3">
                {index === 0 ? (!budgetValid ? 'Enter positive whole amounts. The maximum must cover the minimum.' : 'Choose a move-in date.') : 'Choose an answer for each part to continue.'}
              </p>
            )}
            <div className="flex items-center gap-3">
              {index > 0 && <Button variant="secondary" className="px-4" onClick={() => goTo(index - 1)}>Back</Button>}
              <Button onClick={next} disabled={saving} className="flex-1 sm:flex-none sm:ml-auto px-4 text-sm">
                {!isLast ? 'Continue' : !complete ? 'Review answers' : editing ? changed ? 'Save changes' : 'Back to profile' : 'Optional questions'}
                <ChevronRight className="size-4" aria-hidden />
              </Button>
            </div>
          </div>
        </div>
      </main>
    </>
  )
}
