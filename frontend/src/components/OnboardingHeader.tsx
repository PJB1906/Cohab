import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useOnboarding } from '@/features/onboarding/OnboardingContext'
import { Logo } from './Logo'
import { ThemeSwitch } from './ThemeSwitch'
import { Dialog } from './ui/dialog'
import { Button } from './ui/button'

export function OnboardingHeader({ back, listing = false, dirty = false, busy = false, listingError }: {
  back?: string
  listing?: boolean
  dirty?: boolean
  busy?: boolean
  listingError?: string
}) {
  const { editing, changed, saving, save, saveError, complete } = useOnboarding()
  const [confirmExit, setConfirmExit] = useState(false)
  const navigate = useNavigate()
  const error = listing ? listingError : saveError
  const destination = editing ? '/profile' : back ?? '/matches'
  const unsaved = listing ? dirty : editing && changed

  return (
    <>
      <header className="sticky top-0 z-40 bg-cohab-card/95 backdrop-blur border-b border-cohab-border">
        <div className="max-w-[1180px] mx-auto px-3 sm:px-6 min-h-16 flex items-center gap-2">
          {destination && (
            <button type="button" disabled={busy || saving} aria-label={editing ? 'Back to profile' : back ? 'Previous step' : 'Back to matches'}
              onClick={() => unsaved ? setConfirmExit(true) : navigate(destination)}
              className="size-11 shrink-0 grid place-items-center rounded-full hover:bg-cohab-tint text-cohab-ink">
              <ArrowLeft className="size-5" aria-hidden />
            </button>
          )}
          <Logo pilot={false} className="max-[376px]:[&>span>span]:hidden" />
          <div className="flex-1" />
          <ThemeSwitch />
          {editing && (
            <Button size="sm" className="h-11 px-4" disabled={busy || saving || !unsaved || (!listing && !complete)}
              type={listing ? 'submit' : 'button'} form={listing ? 'listing-form' : undefined}
              onClick={listing ? undefined : save}>
              {busy || saving ? 'Saving…' : 'Save changes'}
            </Button>
          )}
        </div>
        {error && <p className="text-cohab-accent text-sm text-center pb-3 px-4" role="alert">{error}</p>}
      </header>
      <Dialog open={confirmExit} onClose={() => setConfirmExit(false)} title="Discard changes?">
        <p className="text-sm mb-5">Leaving now will discard your changes to this section.</p>
        <div className="flex flex-col gap-2">
          <Button onClick={() => setConfirmExit(false)}>Keep editing</Button>
          <Button variant="danger" onClick={() => navigate(destination)}>Discard changes</Button>
        </div>
      </Dialog>
    </>
  )
}
