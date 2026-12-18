import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSession } from '@/hooks/useSession'
import { android } from '@/android'
import { ApiError } from '@/api/client'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { profileApi } from '@/api/profile'
import { OPTIONAL_TIER2_QUESTIONS, REQUIRED_QUESTIONNAIRE_KEYS, REQUIRED_QUESTIONS } from '@/data/questionnaire'
import type { GenderPreference, PetTolerance, ProfileOut, ProfileUpsertRequest } from '@/api/types'

// First-run answers stay in this tab until the member saves their profile.
// Subsequent edits start with the account's saved answers.
export interface OnboardingDraft {
  city: string
  budgetMin: string
  budgetMax: string
  moveInDate: string
  genderPreference: GenderPreference
  hasPet: boolean
  petTolerance: PetTolerance
  severeAllergy: string[]
  kitchenAllergens: string[]
  smokingDealbreaker: boolean
  answers: Record<string, string>
  optAnswers: Record<string, string>
  interests: string[]
  notes: string
  importantAttributes: string[]
}

const EMPTY_DRAFT: OnboardingDraft = {
  city: 'Bangalore',
  budgetMin: '',
  budgetMax: '',
  moveInDate: '',
  genderPreference: 'any',
  hasPet: false,
  petTolerance: 'comfortable',
  severeAllergy: [],
  kitchenAllergens: [],
  smokingDealbreaker: false,
  answers: {},
  optAnswers: {},
  interests: [],
  notes: '',
  importantAttributes: [],
}


/** A saved profile as an editable draft. Without this, opening any onboarding
 * screen from Profile ("edit") started from an empty draft: the last screen
 * then submitted a blank budget and move-in date, the API rejected it, and
 * the raw validation JSON was shown to the user. Worse, a filled-in required
 * screen would have overwritten the rest of the profile with blanks. */
function draftFromProfile(p: ProfileOut): OnboardingDraft {
  const answers: Record<string, string> = {}
  const optAnswers: Record<string, string> = {}
  for (const [key, value] of Object.entries(p.questionnaire ?? {})) {
    if (typeof value !== 'string' || key === 'lifestyle_notes') continue
    if (REQUIRED_QUESTIONNAIRE_KEYS.includes(key)) answers[key] = value
    else optAnswers[key] = value
  }
  const interests = p.questionnaire?.interests
  const notes = p.questionnaire?.lifestyle_notes
  return {
    city: p.city,
    budgetMin: String(p.budget_min),
    budgetMax: String(p.budget_max),
    moveInDate: p.move_in_date,
    genderPreference: p.gender_preference as GenderPreference,
    hasPet: p.has_pet,
    petTolerance: p.pet_tolerance as PetTolerance,
    severeAllergy: p.severe_allergy ?? [],
    kitchenAllergens: p.kitchen_allergens ?? [],
    smokingDealbreaker: p.smoking_dealbreaker,
    answers,
    optAnswers,
    interests: Array.isArray(interests) ? (interests as string[]) : [],
    notes: typeof notes === 'string' ? notes : '',
    importantAttributes: p.important_attributes ?? [],
  }
}

function readStoredDraft(key: string): OnboardingDraft {
  try {
    const raw = (android ? localStorage : sessionStorage).getItem(key)
    if (raw) return { ...EMPTY_DRAFT, ...JSON.parse(raw) }
  } catch {
    // Fall back to in-memory state if storage is unavailable.
  }
  return EMPTY_DRAFT
}

function asRequest(draft: OnboardingDraft, profile: ProfileOut | null): ProfileUpsertRequest {
  const questionnaire = { ...profile?.questionnaire }
  for (const question of OPTIONAL_TIER2_QUESTIONS) {
    for (const part of question.parts) delete questionnaire[part.key]
  }
  return {
    city: draft.city,
    budget_min: Number(draft.budgetMin),
    budget_max: Number(draft.budgetMax),
    move_in_date: draft.moveInDate,
    gender_preference: draft.genderPreference,
    severe_allergy: draft.severeAllergy.map(s => s.trim()).filter(Boolean),
    kitchen_allergens: draft.kitchenAllergens.map(s => s.trim()).filter(Boolean),
    has_pet: draft.hasPet,
    pet_tolerance: draft.petTolerance,
    smoking_dealbreaker: draft.smokingDealbreaker,
    questionnaire: {
      ...questionnaire,
      ...draft.answers,
      ...draft.optAnswers,
      interests: draft.interests,
      lifestyle_notes: draft.notes,
    },
    important_attributes: draft.importantAttributes,
  }
}

const OnboardingContext = createContext<{
  draft: OnboardingDraft
  update: (patch: Partial<OnboardingDraft>) => void
  editing: boolean
  changed: boolean
  saving: boolean
  saveError: string | null
  save: () => void
  budgetValid: boolean
  complete: boolean
} | null>(null)

export function OnboardingProvider({ children }: { children: ReactNode }) {
  const { data: user } = useSession()
  const profile = useQuery({
    queryKey: ['profile', 'draft-seed', user?.id],
    queryFn: async () => {
      try {
        return await profileApi.get()
      } catch (e) {
        if (e instanceof ApiError && e.status === 404) return null
        throw e
      }
    },
    retry: false,
    gcTime: 0,
  })

  if (profile.isError) {
    return (
      <div role="alert" className="max-w-md p-6 mx-auto mt-12 text-center">
        <p>Couldn’t load your saved preferences.</p>
        <button className="text-cohab-primary h-11 font-bold" onClick={() => profile.refetch()}>Try again</button>
      </div>
    )
  }
  if (!user || profile.data === undefined) return <p className="p-8 text-center" role="status">Loading preferences…</p>
  return <DraftEditor key={user.id} accountId={user.id} profile={profile.data}>{children}</DraftEditor>
}

function DraftEditor({ children, profile, accountId }: { children: ReactNode; profile: ProfileOut | null; accountId: string }) {
  const storageKey = `cohab.onboarding.draft.${accountId}`
  const [initial] = useState(() => profile ? draftFromProfile(profile) : readStoredDraft(storageKey))
  const [draft, setDraft] = useState(initial)
  const editing = profile !== null
  const navigate = useNavigate()
  const client = useQueryClient()
  const min = Number(draft.budgetMin)
  const max = Number(draft.budgetMax)
  const budgetValid = Number.isInteger(min) && Number.isInteger(max) && min > 0 && max >= min
  const complete = budgetValid && Boolean(draft.moveInDate) &&
    REQUIRED_QUESTIONS.every(q => q.parts.every(part => Boolean(draft.answers[part.key])))

  useEffect(() => {
    if (editing || draft === EMPTY_DRAFT) return
    try {
      const storage = android ? localStorage : sessionStorage
      storage.setItem(storageKey, JSON.stringify(draft))
    } catch {
      // The in-memory draft is still usable.
    }
  }, [draft, editing, storageKey])

  const mutation = useMutation({
    mutationFn: () => profileApi.put(asRequest(draft, profile)),
    onSuccess: saved => {
      try {
        const storage = android ? localStorage : sessionStorage
        storage.removeItem(storageKey)
      } catch {
        // No storage available.
      }
      client.setQueryData(['profile'], saved)
      client.invalidateQueries({ queryKey: ['matches'] })
      navigate(editing ? '/profile' : '/matches', { replace: true, state: { saved: 'Preferences saved' } })
    },
  })

  function update(patch: Partial<OnboardingDraft>) {
    if (mutation.isPending) return
    if (mutation.isError) mutation.reset()
    setDraft(prev => ({ ...prev, ...patch }))
  }

  return (
    <OnboardingContext.Provider value={{
      draft, update, editing, budgetValid, complete,
      changed: JSON.stringify(initial) !== JSON.stringify(draft),
      saving: mutation.isPending,
      saveError: mutation.error?.message ?? null,
      save: () => { if (!mutation.isPending) mutation.mutate() },
    }}>
      {children}
    </OnboardingContext.Provider>
  )
}

export function useOnboarding() {
  const ctx = useContext(OnboardingContext)
  if (!ctx) throw new Error('useOnboarding must be used within OnboardingProvider')
  return ctx
}
