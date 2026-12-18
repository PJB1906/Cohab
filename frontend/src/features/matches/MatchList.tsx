import { Select } from '@/components/ui/select'
import { Breakdown, Compare, Skeletons, UndoPass } from './DecisionTools'
import { usePreviews } from './previews'
import { Discover } from './Discover'
import type { SearchResult } from '@/components/Assistant'
import { useCallback, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useSession } from '@/hooks/useSession'
import { profileApi } from '@/api/profile'
import { matchesApi } from '@/api/matches'
import { feedbackApi } from '@/api/feedback'
import { insightsApi } from '@/api/v2'
import { MatchCard } from './MatchCard'
import { MatchInsightsPanel } from './MatchInsightsPanel'
import { TastePanel } from './TastePanel'
import { AppShell } from '@/components/AppShell'
import { Tab } from '@/components/Tab'
import { PageBanner } from '@/components/PageBanner'
import { EmptyState, emptyActionClass } from '@/components/EmptyState'
import { Dialog } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { RevealGroup } from '@/components/motion/RevealGroup'
import { cn } from '@/lib/utils'
import { Check, RotateCcw, SlidersHorizontal, Settings2 } from 'lucide-react'

import type { MatchListItem } from '@/api/types'

type SortKey = 'best' | 'budget'
type SeekerFilter = 'all' | 'has_place' | 'needs_place'

const SEEKER_OPTIONS: [SeekerFilter, string][] = [
  ['all', 'Anyone'],
  ['has_place', 'Has a place'],
  ['needs_place', 'Needs a place'],
]

type RoomFilter = 'any' | 'private' | 'shared'
type WindowFilter = 'any' | '14' | '30'

const ROOM_OPTIONS: [RoomFilter, string][] = [
  ['any', 'Any'],
  ['private', 'Private'],
  ['shared', 'Shared'],
]

const WINDOW_OPTIONS: [WindowFilter, string][] = [
  ['14', '±14 days'],
  ['30', '±30 days'],
  ['any', 'Any date'],
]

interface Filters {
  sortBy: SortKey
  seekerFilter: SeekerFilter
  rentMin: string
  rentMax: string
  cities: string[]
  localities: string[]
  room: RoomFilter
  moveWindow: WindowFilter
}

const defaults: Filters = {
  sortBy: 'best', seekerFilter: 'all', rentMin: '', rentMax: '',
  cities: [], localities: [], room: 'any', moveWindow: 'any',
}

function toggle(values: string[], value: string) {
  return values.includes(value) ? values.filter(v => v !== value) : [...values, value]
}

function moveInGapDays(item: MatchListItem, mine?: string): number | null {
  const theirs = item.listing_available_from ?? item.move_in_date
  if (!theirs || !mine) return null
  const a = new Date(theirs).getTime()
  const b = new Date(mine).getTime()
  if (Number.isNaN(a) || Number.isNaN(b)) return null
  return Math.abs(a - b) / 86_400_000
}

function matchesFilters(
  item: MatchListItem,
  seekerFilter: SeekerFilter,
  cities: string[],
  localities: string[],
  room: RoomFilter,
  moveWindow: WindowFilter,
  min: number | null,
  max: number | null,
  myMoveIn?: string,
): boolean {
  if (seekerFilter !== 'all' && item.seeker_type !== seekerFilter) return false
  if (cities.length > 0 && !cities.includes(item.city)) return false
  if (min !== null && item.budget_max < min) return false
  if (max !== null && item.budget_min > max) return false
  // Room type and locality only exist on a candidate who has a place, so a
  // set filter necessarily narrows to those candidates.
  if (localities.length > 0 && !localities.includes(item.listing_locality ?? '')) return false
  if (room !== 'any' && item.listing_room_type !== room) return false
  if (moveWindow !== 'any') {
    const gap = moveInGapDays(item, myMoveIn)
    if (gap !== null && gap > Number(moveWindow)) return false
  }
  return true
}

export function MatchList() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['matches'],
    queryFn: () => matchesApi.list(),
  })

  const { data: pending } = useQuery({
    queryKey: ['feedback', 'pending'],
    queryFn: () => feedbackApi.pending(),
  })

  // `pool: null` from the insights endpoint means this account has no
  // preference profile yet, which is a different empty state from "nobody
  // fits": the fix is to finish the profile, not to wait.
  const { data: insights } = useQuery({ queryKey: ['matches', 'insights'], queryFn: insightsApi.get, staleTime: 60_000 })
  const noProfile = insights !== undefined && insights.pool === null

  const [selection, setSelection] = useState<string[]>([])
  const [preview,inspect] = useState<string>()
  const [search,apply] = useState<SearchResult>()
  const previews = usePreviews(data??[])
  const picked = (data??[]).filter(item=>selection.includes(item.match_id))
  const remove = (id:string) => setSelection(list=>list.filter(x=>x!==id))
  // Keep card props stable while the filter sheet or a desktop preview changes.
  const togglePick = useCallback((id: string) => {
    setSelection(previous => {
      if (previous.includes(id)) return previous.filter(value => value !== id)
      const active = (data ?? []).filter(item => previous.includes(item.match_id))
      if (active.length >= 3) return previous
      return [...active.map(item => item.match_id), id]
    })
  }, [data])
  const [showFilters, setShowFilters] = useState(false)
  const [showInsights, setShowInsights] = useState(false)
  // Keep choices in memory across visits to a match or chat. Logout clears the cache.
  const { data: user } = useSession()
  const client = useQueryClient()
  const key = ['browse-filters', user?.id]
  const { data: currentFilters } = useQuery({
    queryKey: key, queryFn: () => defaults, enabled: false, initialData: defaults,
  })
  const { sortBy, seekerFilter, rentMin, rentMax, cities, localities, room, moveWindow } = currentFilters
  function change(patch: Partial<Filters>) {
    client.setQueryData<Filters>(key, prev => ({ ...defaults, ...prev, ...patch }))
  }

  const profile = useQuery({
    queryKey: ['profile'],
    queryFn: profileApi.get,
    enabled: moveWindow !== 'any' && Boolean(data?.length),
    retry: false,
    staleTime: 60_000,
  })
  const myMoveIn = profile.data?.move_in_date
  const hasPlace = user?.seeker_type === 'has_place'
  const invalidRent = Boolean(rentMin && rentMax && Number(rentMax) < Number(rentMin))

  const allCities = useMemo(() => Array.from(new Set((data ?? []).map((m) => m.city))).sort(), [data])

  // Only candidates with a listing have a locality, so this list is naturally
  // limited to the "has a place" side of the pool.
  const allLocalities = useMemo(
    () =>
      Array.from(new Set((data ?? []).map((m) => m.listing_locality).filter((l): l is string => Boolean(l)))).sort(),
    [data],
  )

  function resetFilters() {
    apply(undefined)
    change({ ...defaults, sortBy })
  }

  const filtered = useMemo(() => {
    if (!data || invalidRent) return []
    const min = rentMin ? Number(rentMin.replace(/[^\d]/g, '')) || null : null
    const max = rentMax ? Number(rentMax.replace(/[^\d]/g, '')) || null : null
    const list = data.filter((m) =>
      (!search || search.ids.includes(m.match_id)) && matchesFilters(m, seekerFilter, cities, localities, room, moveWindow, min, max, myMoveIn),
    )
    if (sortBy === 'budget') {
      return [...list].sort((a, b) => a.budget_min - b.budget_min)
    }
    return list
  }, [data, seekerFilter, cities, localities, room, moveWindow, rentMin, rentMax, sortBy, myMoveIn, invalidRent, search])

  // Observe new cards after a filter or sort change, including same-size result sets.
  const runKey = useMemo(() => filtered.map((m) => m.match_id).join(','), [filtered])

  const current = filtered.find(m=>m.match_id===preview)
  const excludedCount = (data?.length ?? 0) - filtered.length
  const filterCount = cities.length + localities.length + [seekerFilter !== 'all', room !== 'any', moveWindow !== 'any', rentMin || rentMax].filter(Boolean).length
  const countLine = data ? `${filtered.length} ${filtered.length === 1 ? 'match' : 'matches'}` : 'Your matches'

  const emptyMessage =
    data && data.length === 0
      ? noProfile
        ? null
        : "New matches will appear here as verified students join your area."
      : data && filtered.length === 0
        ? 'Try widening your rent range or clearing a filter.'
        : null

  const profilePrompt = data && data.length === 0 && noProfile && (
    <EmptyState
      art="moving"
      title="Finish your profile"
      action={
        <Link to={hasPlace ? '/onboarding/listing' : '/onboarding/questionnaire'} className={emptyActionClass}>
          {hasPlace ? 'Review your room and preferences' : 'Answer the questions'}
        </Link>
      }
    >
      Matches are worked out from your budget, move-in date and lifestyle answers. It takes about four minutes.
    </EmptyState>
  )

  const pendingBanner = pending && pending.length > 0 && (
    <div className="bg-cohab-tint border border-cohab-primary/30 rounded-[22px] p-4 mb-5">
      <p className="text-[13.5px] font-medium text-cohab-ink mb-2">
        {pending.length === 1 ? 'One match is' : `${pending.length} matches are`} waiting on your feedback.
      </p>
      <div className="flex flex-col gap-1.5">
        {pending.map((p) => (
          <Link key={p.match_id} to={`/matches/${p.match_id}`} className="text-[13px] text-cohab-primary font-medium">
            How did it go with {p.other_user_name}? →
          </Link>
        ))}
      </div>
    </div>
  )

  const filters = (
    <>
      <div className="flex items-baseline justify-between mb-[18px]">
        <h2 className="hidden lg:flex items-center gap-2 text-[17px] font-bold text-cohab-ink">
          <SlidersHorizontal className="size-4 text-cohab-primary" aria-hidden />
          Filters
        </h2>
        <button
          type="button"
          onClick={resetFilters} disabled={!filterCount}
          className="inline-flex items-center gap-1 text-xs font-bold text-cohab-primary cursor-pointer disabled:text-cohab-subtle hover:underline underline-offset-4"
        >
          <RotateCcw className="size-3" aria-hidden />
          Reset
        </button>
      </div>

      <p className="label text-[10px] text-cohab-subtle mb-2.5">Monthly rent</p>
      <div className="flex items-center gap-2 mb-5">
        <Input
          value={rentMin}
          onChange={(e) => change({ rentMin: e.target.value.replace(/\D/g, '') })}
          aria-label="Minimum monthly rent" inputMode="numeric" placeholder="₹ Min"
          className="px-2.5 py-2.5 text-base min-w-0 rounded-[10px] cohab-desktop:py-2.5 cohab-desktop:text-[13px]"
        />
        <span className="text-cohab-placeholder">–</span>
        <Input
          value={rentMax}
          onChange={(e) => change({ rentMax: e.target.value.replace(/\D/g, '') })}
          aria-label="Maximum monthly rent" inputMode="numeric" placeholder="₹ Max"
          className="px-2.5 py-2.5 text-base min-w-0 rounded-[10px] cohab-desktop:py-2.5 cohab-desktop:text-[13px]"
        />
      </div>

      {invalidRent && <p role="alert" className="text-sm text-cohab-accent -mt-2 mb-4">Maximum rent must cover the minimum.</p>}
      <p className="label text-[10px] text-cohab-subtle mb-2.5">City</p>
      <div className="flex flex-col gap-[7px] mb-5">
        {allCities.map((city) => {
          const selected = cities.includes(city)
          const count = (data ?? []).filter((m) => m.city === city).length
          return (
            <button
              key={city}
              type="button"
              onClick={() => change({ cities: toggle(cities, city) })}
              aria-pressed={selected}
              className={cn(
                'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] text-left cursor-pointer transition-colors',
                selected ? 'bg-cohab-tint text-cohab-primary font-semibold' : 'bg-transparent hover:bg-cohab-row-tint',
              )}
            >
              <span className={cn('w-[18px] h-[18px] rounded-[6px] border-[1.5px] flex-none grid place-items-center transition-colors', selected ? 'bg-cohab-fill border-cohab-fill text-cohab-on-fill' : 'bg-cohab-card border-cohab-border')}>{selected && <Check className="size-3" strokeWidth={3.2} aria-hidden />}</span>
              <span className="flex-1 text-cohab-ink">{city}</span>
              <span className="text-[11px] font-bold tabular-nums text-cohab-subtle bg-cohab-row-tint rounded-full px-2 py-0.5">{count}</span>
            </button>
          )
        })}
        {allCities.length === 0 && <p className="text-xs text-cohab-placeholder">No matches yet</p>}
      </div>

      {/* Locality / Room type / Move-in window (D-13.14) — the mockup's
          own sidebar has all three and the app shipped without them. All
          are computed from fields the API already sends; only
          `listing_locality` had to be added to the payload. */}
      {allLocalities.length > 0 && (
        <>
          <p className="label text-[10px] text-cohab-subtle mb-2.5">Locality</p>
          <div className="flex flex-col gap-[7px] mb-5">
            {allLocalities.map((locality) => {
              const selected = localities.includes(locality)
              const count = (data ?? []).filter((m) => m.listing_locality === locality).length
              return (
                <button
                  key={locality}
                  type="button"
                  onClick={() => change({ localities: toggle(localities, locality) })}
                  aria-pressed={selected}
                  className={cn(
                    'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] text-left cursor-pointer transition-colors',
                    selected ? 'bg-cohab-tint text-cohab-primary font-semibold' : 'bg-transparent hover:bg-cohab-row-tint',
                  )}
                >
                  <span className={cn('w-[18px] h-[18px] rounded-[6px] border-[1.5px] flex-none grid place-items-center transition-colors', selected ? 'bg-cohab-fill border-cohab-fill text-cohab-on-fill' : 'bg-cohab-card border-cohab-border')}>{selected && <Check className="size-3" strokeWidth={3.2} aria-hidden />}</span>
                  <span className="flex-1 text-cohab-ink">{locality}</span>
                  <span className="text-[11px] font-bold tabular-nums text-cohab-subtle bg-cohab-row-tint rounded-full px-2 py-0.5">{count}</span>
                </button>
              )
            })}
          </div>
        </>
      )}

      <p className="label text-[10px] text-cohab-subtle mb-2.5">Housing situation</p>
      <div className="flex flex-wrap gap-2 mb-[18px]">
        {SEEKER_OPTIONS.map(([value, label]) => (
          <Tab key={value} selected={seekerFilter === value} onClick={() => change({ seekerFilter: value })}>
            {label}
          </Tab>
        ))}
      </div>

      <p className="label text-[10px] text-cohab-subtle mb-2.5">Room type</p>
      <div className="flex flex-wrap gap-2 mb-5">
        {ROOM_OPTIONS.map(([value, label]) => (
          <Tab key={value} selected={room === value} onClick={() => change({ room: value })}>
            {label}
          </Tab>
        ))}
      </div>

      <p className="label text-[10px] text-cohab-subtle mb-2.5">Move-in window</p>
      <div className="flex flex-wrap gap-2 mb-5">
        {WINDOW_OPTIONS.map(([value, label]) => (
          <Tab key={value} selected={moveWindow === value} onClick={() => change({ moveWindow: value })}>
            {label}
          </Tab>
        ))}
      </div>

      <div className="border-t border-cohab-border pt-3.5">
        <p className="text-xs leading-[1.5] text-cohab-subtle">
          Edit your profile to change deal-breakers.
          {excludedCount > 0 &&
            ` ${excludedCount} candidate${excludedCount === 1 ? '' : 's'} excluded by your filters.`}
        </p>
      </div>
    </>
  )

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl lg:max-w-[1340px] px-3 sm:px-6 py-4 sm:py-6 grid lg:grid-cols-[272px_minmax(0,1fr)] gap-6 items-start">
        <aside aria-label="Match filters" tabIndex={0} className="hidden lg:block sticky top-[80px] max-h-[calc(100dvh-110px)] overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden surface rounded-[22px] p-5">
          {filters}
        </aside>
        <div className="min-w-0">
          <PageBanner photo="/photos/living-bright.webp" title={countLine} size="sm" className="min-h-0">
            <p className="text-sm text-white max-w-[38ch]">Scores reflect your current preferences. Chat when you both show interest.</p>
          </PageBanner>
          <UndoPass/>
          {data && data.length>0 && <Discover items={data} search={search} apply={apply}/>}
          <div className="flex gap-1 sm:gap-2 items-center py-3 sm:py-4">
            <button type="button" onClick={() => setShowFilters(true)} aria-haspopup="dialog"
              className="lg:hidden inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 h-11 rounded-full border border-cohab-border bg-cohab-card text-sm font-semibold text-cohab-ink">
              <SlidersHorizontal className="size-4" aria-hidden /> Filters{filterCount > 0 && ` (${filterCount})`}
            </button>
            {data && data.length > 0 && (
              <button type="button" aria-expanded={showInsights} onClick={() => setShowInsights(v => !v)}
                className={cn('inline-flex items-center justify-center h-11 gap-2 px-3 rounded-full text-sm font-semibold', showInsights ? 'bg-cohab-tint text-cohab-primary' : 'hover:bg-cohab-card')}>
                <Settings2 className="size-5 max-sm:min-[375px]:hidden" aria-hidden />
                <span className="max-sm:sr-only">How matches are ranked</span>
                <span className="sm:hidden max-[374px]:hidden" aria-hidden>Ranking</span>
              </button>
            )}
            <label className="relative ml-auto min-w-0">
              <Select label="Sort matches" value={sortBy} onChange={value=>change({sortBy:value as SortKey})}
                className="rounded-full font-semibold" options={[{value:'best',label:'Best match'},{value:'budget',label:'Lowest rent'}]} />
            </label>
          </div>
          {showInsights && data && (
            <>
              <TastePanel className="mb-4" />
              <MatchInsightsPanel className="mb-4" listSize={data.length} />
            </>
          )}
          {moveWindow !== 'any' && profile.isError && (
            <p role="alert" className="text-sm mb-4">Date filter unavailable. <button className="text-cohab-primary font-bold" onClick={() => profile.refetch()}>Try again</button></p>
          )}
          {pendingBanner}
          {isLoading && <Skeletons/>}
          {previews.isError && <button className="py-2 text-sm underline" onClick={()=>previews.refetch()}>Reload compatibility details</button>}
          <Compare items={picked} info={previews.data??{}} clear={()=>setSelection([])} remove={remove}/>
          {error && <p role="alert">Couldn’t load matches. <button className="text-cohab-primary font-bold" onClick={() => refetch()}>Try again</button></p>}
          {emptyMessage && (
            <EmptyState art="searching" title={data?.length ? 'No matches fit these filters' : 'No matches yet'}
              action={filterCount || search ? <button onClick={resetFilters} className={emptyActionClass}>Clear filters</button> : undefined}>
              {emptyMessage}
            </EmptyState>
          )}
          {data?.length === 0 && !noProfile && <MatchInsightsPanel listSize={0} />}
          {profilePrompt}
          <div className={cn(current && 'min-[1100px]:grid min-[1100px]:grid-cols-2 gap-4 items-start')}>
            <RevealGroup className={cn('grid grid-cols-1 gap-4',!current && 'cohab-desktop:grid-cols-2')} runKey={runKey}>
              {filtered.map(item => (
                <MatchCard
                  key={item.match_id}
                  item={item}
                  info={previews.data?.[item.match_id]}
                  picked={selection.includes(item.match_id)}
                  full={picked.length >= 3}
                  toggle={togglePick}
                  inspect={inspect}
                />
              ))}
            </RevealGroup>
            {current && <aside key={current.match_id} className="cohab-expand hidden min-[1100px]:block sticky top-[132px] max-h-[calc(100dvh-150px)] overflow-auto surface rounded-[22px] p-5">
              <div className="flex justify-between gap-4 items-center mb-3">
                <Link to={'/matches/'+current.match_id} className="text-xl font-bold">{current.candidate_name} ↗</Link>
                <button onClick={()=>inspect(undefined)} className="text-sm text-cohab-primary font-bold h-11">Close</button>
              </div>
              <Breakdown info={previews.data?.[current.match_id]}/>
            </aside>}
          </div>
        </div>
      </div>
      <Dialog open={showFilters} onClose={() => setShowFilters(false)} title="Filters" className="max-w-xl"
        scrollClassName="[scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {filters}
        <button disabled={invalidRent} onClick={() => setShowFilters(false)} className="sticky bottom-0 w-full mt-4 h-12 rounded-full bg-cohab-fill text-cohab-on-fill font-bold disabled:opacity-50">
          Show {countLine}
        </button>
      </Dialog>
    </AppShell>
  )
}
