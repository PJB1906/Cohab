import { Assistant } from '@/components/Assistant'
import { useEffect, useState } from 'react'
import { android } from '@/android'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { OnboardingHeader } from '@/components/OnboardingHeader'
import { PageTransition } from '@/components/motion/PageTransition'
import { useNavigate } from 'react-router-dom'
import { listingApi } from '@/api/listing'
import { ApiError } from '@/api/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useOnboarding } from './OnboardingContext'
import { PhotoUpload } from '@/components/PhotoUpload'
import { ChipPill } from '@/components/OptionPill'
import { useSession } from '@/hooks/useSession'
import type { ListingOut, RoomType } from '@/api/types'

// Proposed tag set — PRD/spec don't enumerate specific amenities.
const AMENITIES = ['Wi-Fi', 'Washing machine', 'Fridge', 'Geyser', 'Power backup', 'AC', 'Attached bath', 'Parking']

const ROOM_TYPES: { value: RoomType; label: string }[] = [
  { value: 'private', label: 'Private room' },
  { value: 'shared', label: 'Shared room' },
]

const photoLabels = ['Living room', 'Bedroom', 'Kitchen', 'Building']

export function ListingForm() {
  const { data: user } = useSession()
  const listing = useQuery({
    queryKey: ['listing', 'form-seed', user?.id],
    queryFn: async () => {
      try {
        return await listingApi.get()
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) return null
        throw err
      }
    },
    retry: false,
    gcTime: 0,
  })

  if (listing.isError) return (
    <>
      <OnboardingHeader listing />
      <div className="p-6 text-center" role="alert">
        <p>Couldn’t load your listing.</p>
        <Button variant="ghost" onClick={() => listing.refetch()}>Try again</Button>
      </div>
    </>
  )
  if (listing.data === undefined) return <p role="status" className="p-6 text-center">Loading your listing…</p>
  return <ListingEditor key={user?.id} accountId={user?.id} listing={listing.data} />
}

function ListingEditor({ listing, accountId }: { listing: ListingOut | null, accountId?:string }) {
  const navigate = useNavigate()
  const client = useQueryClient()
  const { editing } = useOnboarding()
  const [initial, setInitial] = useState(() => ({
    km: String(listing?.campus_km??''),
    description: listing?.description??'',
    locality: listing?.locality ?? '',
    rent: String(listing?.rent_per_person ?? ''),
    deposit: String(listing?.deposit ?? ''),
    available: listing?.available_from ?? '',
    housemates: String(listing?.current_housemates ?? 0),
    room: listing?.room_type ?? 'private',
    amenities: listing?.amenities ?? [],
    photos: listing?.photos ?? [],
  }))
  const draftKey = android && accountId ? 'cohab.draft.listing.' + accountId : ''
  const [draft, setDraft] = useState<typeof initial>(() => {
    try {
      const entry = draftKey && localStorage.getItem(draftKey)
      if (entry) {
        const parsed = JSON.parse(entry)
        if (parsed.base === JSON.stringify(initial)) return parsed.draft
      }
    } catch { /* Use the server version. */ }
    return initial
  })
  const [uploads, setUploads] = useState(0)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')
  const dirty = JSON.stringify(initial) !== JSON.stringify(draft)
  const busy = saving || uploads > 0
  useEffect(() => {
    if (!draftKey) return
    try {
      if (dirty) localStorage.setItem(draftKey, JSON.stringify({base: JSON.stringify(initial), draft}))
      else localStorage.removeItem(draftKey)
    } catch { /* Keep editing in memory. */ }
  }, [initial, draft, dirty, draftKey])

  function update(patch: Partial<typeof draft>) {
    setSaved(false)
    setError('')
    setDraft(prev => ({ ...prev, ...patch }))
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const stay = (event.nativeEvent as SubmitEvent).submitter?.id === 'save-stay'
    if (!draft.locality.trim()) return setError('Enter the neighbourhood of the room.')
    setSaving(true)
    setError('')
    try {
      const result = await listingApi.put({
        campus_km: draft.km?Number(draft.km):null,
        description: draft.description.trim(),
        locality: draft.locality.trim(),
        rent_per_person: Number(draft.rent),
        deposit: Number(draft.deposit),
        available_from: draft.available,
        current_housemates: Number(draft.housemates),
        room_type: draft.room,
        amenities: draft.amenities,
        photos: draft.photos.filter(Boolean),
      })
      client.setQueryData(['listing'], result)
      if (draftKey) {
        try { localStorage.removeItem(draftKey) } catch { /* Storage unavailable. */ }
      }
      client.invalidateQueries({ queryKey: ['matches'] })
      if (stay) {
        setInitial(draft)
        setSaved(true)
      } else if (editing) {
        navigate('/profile', { replace: true, state: { saved: 'Listing saved' } })
      } else navigate('/onboarding/questionnaire')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Couldn’t save your listing. Try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <OnboardingHeader listing dirty={dirty} busy={busy} listingError={error} />
      <PageTransition>
        <main className="max-w-[1080px] mx-auto px-4 sm:px-6 py-5 sm:py-8">
          <p className="label text-cohab-primary mb-2">Your listing</p>
          <h1 className="text-[28px] sm:text-[36px] leading-tight font-extrabold">Tell us about the room</h1>
          <p className="mt-2 mb-6 text-[15px]">Share the neighbourhood and costs. Keep your exact address private.</p>
          <form id="listing-form" onSubmit={submit}>
            {draftKey && dirty && <button type="button" disabled={busy} className="text-sm font-bold text-cohab-primary mb-4 min-h-11"
              onClick={() => setDraft(initial)}>Discard unsaved changes</button>}
            <fieldset disabled={saving} className="grid lg:grid-cols-2 gap-4 min-w-0">
              <section className="surface rounded-[22px] p-5 sm:p-6 min-w-0">
                <h2 className="text-xl font-bold mb-5">Location and costs</h2>
                <Label htmlFor="locality">Neighbourhood</Label>
                <Input id="locality" required placeholder="e.g. Koramangala" value={draft.locality} onChange={e => update({ locality: e.target.value })} />
                <div className="grid sm:grid-cols-2 gap-4 mt-4">
                  <div>
                    <Label htmlFor="rent">Monthly rent per person (₹)</Label>
                    <Input id="rent" required type="number" min="1" inputMode="numeric" value={draft.rent} onChange={e => update({ rent: e.target.value })} />
                  </div>
                  <div>
                    <Label htmlFor="deposit">Security deposit (₹)</Label>
                    <Input id="deposit" required type="number" min="0" inputMode="numeric" placeholder="0 if none" value={draft.deposit} onChange={e => update({ deposit: e.target.value })} />
                  </div>
                  <div className="min-w-0">
                    <Label htmlFor="available">Available from</Label>
                    <Input id="available" required type="date" value={draft.available} onChange={e => update({ available: e.target.value })} />
                  </div>
                  <div>
                    <Label htmlFor="housemates">Current housemates</Label>
                    <Input id="housemates" required type="number" min="0" inputMode="numeric" value={draft.housemates} onChange={e => update({ housemates: e.target.value })} />
                  </div>
                </div>
                <Label className="mt-4" htmlFor="km">Approximate distance from campus (km, optional)</Label>
                <Input id="km" type="number" inputMode="decimal" step="0.1" min="0" max="500" value={draft.km} onChange={e=>update({km:e.target.value})}/>
                <fieldset className="mt-5">
                  <legend className="text-sm font-semibold mb-2">Room type</legend>
                  <div className="flex flex-wrap gap-2">
                    {ROOM_TYPES.map(rt => (
                      <ChipPill key={rt.value} selected={draft.room === rt.value} onClick={() => update({ room: rt.value })}>{rt.label}</ChipPill>
                    ))}
                  </div>
                </fieldset>
              </section>
              <section className="surface rounded-[22px] p-5 sm:p-6 min-w-0">
                <h2 className="text-xl font-bold mb-1">Amenities</h2>
                <p className="text-sm mb-4">Choose everything included with the room.</p>
                <div className="flex flex-wrap gap-2">
                  {AMENITIES.map(a => (
                    <ChipPill key={a} selected={draft.amenities.includes(a)} onClick={() => update({
                      amenities: draft.amenities.includes(a) ? draft.amenities.filter(x => x !== a) : [...draft.amenities, a],
                    })}>{a}</ChipPill>
                  ))}
                </div>
                <h2 className="text-xl font-bold mt-6">Photos <span className="text-sm font-normal text-cohab-muted">(optional)</span></h2>
                <p className="text-sm mt-1 mb-4">Show your room to potential roommates. Your first photo appears on your match card. Tap a photo to replace it.</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {photoLabels.map((label, i) => (
                    <PhotoUpload key={label} kind="listing" value={draft.photos[i]} placeholder={label}
                      onUploading={active => setUploads(n => n + (active ? 1 : -1))}
                      onChange={url => {
                        setSaved(false)
                        setDraft(prev => {
                          const photos = [...prev.photos]
                          photos[i] = url
                          return { ...prev, photos }
                        })
                      }} />
                  ))}
                </div>
              </section>
              <section className="surface rounded-[22px] p-5 sm:p-6 min-w-0 lg:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <label htmlFor="description" className="font-bold">Room description</label>
                  {Number(draft.rent)>0 && draft.deposit!=='' && <Assistant task="listing" listing={{rent:Number(draft.rent),deposit:Number(draft.deposit),room:draft.room,amenities:draft.amenities}} onDraft={description=>update({description:description.slice(0,800)})}/>}
                </div>
                <textarea id="description" maxLength={800} placeholder="Describe the room, shared spaces and what’s included. Leave out exact addresses and phone numbers." className="text-base w-full rounded-xl bg-cohab-bg p-3 min-h-28 border border-cohab-border" value={draft.description} onChange={e=>update({description:e.target.value})}/>
                <p className="text-xs mt-2">Optional · {draft.description.length}/800. Editing a listing resets its review status.</p>
              </section>
            </fieldset>
            {saved && <p role="status" className="text-sm text-cohab-primary mt-4">Listing saved</p>}
            {!editing && (
              <div className="flex flex-col sm:flex-row sm:justify-end gap-3 mt-5">
                <Button type="submit" disabled={busy} arrow>Save and continue</Button>
                <Button type="submit" id="save-stay" variant="secondary" disabled={busy || !dirty}>Save and stay here</Button>
              </div>
            )}
          </form>
        </main>
      </PageTransition>
    </>
  )
}
