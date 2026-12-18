import { useEffect, useState, useRef } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Images, ArrowUpRight, BadgeCheck, ChevronLeft, ChevronRight, Plus, Check, X } from 'lucide-react'
import { api } from '@/api/client'
import type { MatchListItem } from '@/api/types'
import { Dialog } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { attributeLabel } from '@/data/attributes'
import { scorePercent } from '@/lib/score'
import { prefersReducedMotion } from '@/lib/motion'
import { cn } from '@/lib/utils'
import { money, rent, date, type Preview } from './previews'

export function Gallery({ photos, hero = false }: { photos: string[]; hero?: boolean }) {
  const [index, setIndex] = useState(0)
  const [open, setOpen] = useState(false)
  const [broken, setBroken] = useState<string[]>([])
  const rail = useRef<HTMLDivElement>(null)
  const activePhoto = useRef<HTMLButtonElement>(null)
  const available = photos.filter((url) => url && !broken.includes(url))
  const count = available.length
  const current = Math.min(index, count - 1)
  if (!count)
    return (
      <p className="flex items-center justify-center p-5 bg-cohab-bg rounded-xl text-sm text-cohab-muted">
        Room photos unavailable
      </p>
    )
  function move(by: number) {
    const next = (current + by + count) % count
    const node = rail.current
    // Jump when wrapping so we never sweep across every photo in the rail.
    const slide = !open && Math.abs(next - current) === 1 && !prefersReducedMotion()
    node?.scrollTo({ left: next * node.clientWidth, behavior: slide ? 'smooth' : 'instant' })
    setIndex(next)
  }
  function controls() {
    return (
      count > 1 &&
      [-1, 1].map((by) => {
        const Icon = by === -1 ? ChevronLeft : ChevronRight
        return (
          <button
            type="button"
            key={by}
            aria-label={by === -1 ? 'Previous photo' : 'Next photo'}
            onClick={() => move(by)}
            className={cn(
              'gallery-action pointer-events-auto absolute top-1/2 -translate-y-1/2 grid place-items-center size-11 rounded-full bg-black/55 text-white hover:bg-black/80',
              by === -1 ? 'left-2' : 'right-2',
            )}
          >
            <Icon size={21} aria-hidden />
          </button>
        )
      })
    )
  }
  return (
    <div
      className={cn(
        'relative min-w-0 overflow-hidden bg-cohab-bg',
        hero
          ? 'w-full h-[clamp(200px,58vw,345px)] min-[1220px]:h-auto min-[1220px]:self-stretch min-[1220px]:min-h-[380px]'
          : 'rounded-2xl mt-4 h-48',
      )}
    >
      <div
        className="absolute inset-0 flex overflow-x-auto overscroll-x-contain snap-x snap-mandatory [scrollbar-width:none]"
        ref={rail}
        onScroll={(e) => {
          const node = e.currentTarget
          if (!node.clientWidth) return
          const position = node.scrollLeft / node.clientWidth
          const settled = Math.round(position)
          if (Math.abs(position - settled) < 0.01 && settled >= 0 && settled < count) setIndex(settled)
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            e.preventDefault()
            const by = e.key === 'ArrowLeft' ? -1 : 1
            move(by)
            const target = e.currentTarget.children[(current + by + count) % count]
            if (target instanceof HTMLElement) target.focus({ preventScroll: true })
          }
        }}
      >
        {available.map((photo, i) => (
          <button
            type="button"
            key={photo + i}
            ref={current === i ? activePhoto : undefined}
            tabIndex={current === i ? 0 : -1}
            className="w-full shrink-0 h-full snap-center snap-always cursor-zoom-in focus-visible:-outline-offset-4"
            onClick={() => {
              setIndex(i)
              setOpen(true)
            }}
            aria-label={'Enlarge room photo ' + (i + 1)}
          >
            <img
              src={photo}
              alt=""
              decoding="async"
              loading={hero && i === 0 ? 'eager' : 'lazy'}
              draggable={false}
              onError={() => setBroken((prev) => [...prev, photo])}
              className="h-full w-full object-cover"
            />
          </button>
        ))}
        {/* Keep arrows inside the native scroller so a swipe can start on either button.
            Overlap the last slide without adding scroll width or blocking photo taps. */}
        {count > 1 && (
          <div className="pointer-events-none sticky right-0 -ml-[100%] w-full shrink-0">
            {controls()}
          </div>
        )}
      </div>
      <span
        aria-live="polite"
        className="pointer-events-none absolute bottom-3 right-3 flex gap-2 items-center px-3 py-1.5 bg-black/70 text-white rounded-full text-xs font-semibold tabular-nums"
      >
        <Images size={15} aria-hidden />
        {current + 1} / {count}
      </span>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        returnFocusRef={activePhoto}
        title={'Room photo ' + (current + 1) + ' of ' + count}
        className="cohab-desktop:max-w-4xl"
      >
        <div className="relative">
          <img
            key={available[current]}
            src={available[current]}
            alt={'Room photo ' + (current + 1)}
            className="room-photo-preview w-full max-h-[70dvh] object-contain rounded-xl"
          />
          {controls()}
        </div>
      </Dialog>
    </div>
  )
}

export function Costs({ monthly, deposit }: { monthly: number; deposit: number }) {
  const [utilities, setUtilities] = useState('')
  const [maintenance, setMaintenance] = useState('')
  const [months, setMonths] = useState('12')
  const total = monthly + Number(utilities) + Number(maintenance)
  return (
    <details className="mt-4 border-t border-cohab-border pt-3">
      <summary className="cursor-pointer py-2 font-bold text-sm text-cohab-primary">
        Calculate full monthly costs
      </summary>
      <p className="text-sm mt-2">Enter your share of monthly bills in rupees. Rent is {money(monthly)}.</p>
      <div className="grid sm:grid-cols-3 gap-3 my-3">
        {(
          [
            ['Utilities', utilities, setUtilities],
            ['Maintenance', maintenance, setMaintenance],
            ['Stay in months', months, setMonths],
          ] as const
        ).map(([label, value, set]) => (
          <label className="text-sm font-semibold" key={label}>
            {label}
            <Input
              inputMode="numeric"
              placeholder="0"
              value={value}
              onChange={(e) => set(e.target.value.replace(/\D/g, '').slice(0, 7))}
            />
          </label>
        ))}
      </div>
      <div role="status" className="rounded-xl bg-cohab-tint p-4 text-sm space-y-1">
        <strong className="text-lg">{money(total)} / month</strong>
        <p>Move-in total including deposit · {money(total + deposit)}</p>
        {!!Number(months) && (
          <p>
            Deposit spread over {months} months · {money(Math.round(total + deposit / Number(months)))} / month
            including bills. A returned deposit reduces this cost.
          </p>
        )}
      </div>
    </details>
  )
}

export function Trust({ info }: { info?: Preview }) {
  if (!info) return null
  return (
    <div className="flex flex-wrap gap-2 text-xs font-semibold text-cohab-primary my-2">
      <span className="inline-flex gap-1 items-center">
        <BadgeCheck size={16} aria-hidden />
        {info.institution} · Email verified
      </span>
      {info.verified_id && <span>ID checked</span>}
      {info.verified_room && <span>Listing reviewed</span>}
      {info.recent && <span className="text-cohab-good">Active in the last day</span>}
    </div>
  )
}

const advice: Record<string, string> = {
  sharing_norm: 'Choose which groceries and kitchen items to share.',
  cost_split_preference: 'Decide which costs to split evenly and which to track separately.',
  communication_style: 'How would you prefer to bring up a problem at home?',
  chore_approach: 'Decide who does the dishes and when to take out the bins.',
  interests: 'Which activities would you enjoy doing together?',
  home_orientation: 'Compare how often each of you expects to be home.',
  sleep_schedule: 'Agree on lights-out times and morning alarms.',
  noise: 'Pick quiet hours for studying and calls.',
  cleanliness_level: 'Set a cleaning schedule for shared spaces.',
  guests: 'Decide how much notice overnight guests need.',
  payment_reliability: 'Pick a bill reminder date before rent is due.',
  diet: 'Discuss shared cookware and separate storage.',
  budget_proximity: 'Agree on a firm ceiling for monthly bills.',
  smoking: 'Discuss a smoke-free home before committing.',
}
export function Breakdown({ info }: { info?: Preview }) {
  if (!info) return <p className="text-sm">No further details available.</p>
  const rows = Object.entries(info.scores).sort((a, b) => b[1] - a[1])
  const low = rows.filter(([, v]) => v < 65).reverse()
  return (
    <div className="space-y-3 text-sm">
      <Trust info={info} />
      {rows.length > 0 && (
        <>
          <div className="space-y-2 rounded-2xl bg-cohab-tint p-4">
            <h3 className="font-bold text-cohab-ink">
              {low.length ? 'Things to discuss' : 'A question to start with'}
            </h3>
            {(low.length ? low.slice(0, 2) : rows.slice(-1)).map(([key]) => (
              <p key={key}>
                <b>{attributeLabel(key)} · </b>
                {advice[key] || 'Compare your routines and agree on a workable house rule.'}
              </p>
            ))}
          </div>
          <p>Each bar shows the lower of your two saved scores. The smallest overlaps come first.</p>
          {[...rows].reverse().map(([key, value]) => (
            <div key={key}>
              <div className="flex justify-between gap-3 mb-1">
                <span>{attributeLabel(key)}</span>
                <b>{value}%</b>
              </div>
              <div className="h-1.5 bg-cohab-track rounded-full">
                <div
                  className={cn('h-full rounded-full', value < 65 ? 'bg-cohab-accent' : 'bg-cohab-primary')}
                  style={{ width: value + '%' }}
                />
              </div>
            </div>
          ))}
        </>
      )}
    </div>
  )
}

export function Note({ id }: { id: string }) {
  const [text, set] = useState<string>()
  const query = useQuery({
    queryKey: ['saved', id, 'note'],
    queryFn: () => api.get<{ text: string }>('/member/' + id + '/note'),
  })
  const save = useMutation({
    mutationFn: () => api.put('/member/' + id + '/note', { text }),
    onSuccess: () => query.refetch(),
  })
  return (
    <div className="pt-3">
      <label className="font-semibold text-sm">
        Private note
        <textarea
          disabled={!query.data || save.isPending}
          maxLength={1500}
          placeholder="Things to remember…"
          className="block w-full text-base border border-cohab-border bg-cohab-bg rounded-xl p-3 mt-2"
          value={text ?? query.data?.text ?? ''}
          onChange={(e) => {
            save.reset()
            set(e.target.value)
          }}
        />
      </label>
      <div className="flex items-center justify-between gap-3 mt-2 text-xs">
        <span role="status">
          {query.isError || save.isError
            ? 'Note unavailable. Try again.'
            : save.isSuccess
              ? 'Saved privately'
              : 'Removed when you unsave this match.'}
        </span>
        <Button
          size="sm"
          disabled={text === undefined || text === query.data?.text}
          loading={save.isPending}
          onClick={() => save.mutate()}
        >
          Save note
        </Button>
      </div>
    </div>
  )
}

export function Skeletons() {
  return (
    <div role="status" className="grid sm:grid-cols-2 gap-4 my-4">
      <span className="sr-only">Loading matches</span>
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="surface rounded-3xl p-5 motion-safe:animate-pulse space-y-4">
          <div className="size-14 rounded-2xl bg-cohab-track" />
          <div className="w-3/4 h-5 bg-cohab-track rounded" />
          <div className="w-full h-4 bg-cohab-track rounded" />
          <div className="w-2/3 h-4 bg-cohab-track rounded" />
        </div>
      ))}
    </div>
  )
}

export function Pick({
  active,
  full,
  toggle,
  name,
}: {
  active: boolean
  full: boolean
  toggle: () => void
  name: string
}) {
  return (
    <button
      aria-pressed={active}
      aria-label={'Compare ' + name}
      onClick={toggle}
      disabled={full && !active}
      className="relative inline-flex items-center gap-1 text-sm font-semibold min-h-11 disabled:opacity-45 aria-pressed:text-cohab-primary"
    >
      {active ? <Check size={16} /> : <Plus size={16} />}Compare
    </button>
  )
}

export function Compare({
  items,
  info,
  clear,
  remove,
}: {
  items: MatchListItem[]
  info: Record<string, Preview>
  clear: () => void
  remove: (id: string) => void
}) {
  const [open, set] = useState(false)
  if (!items.length) return null
  const rows: [string, (item: MatchListItem, detail?: Preview) => string][] = [
    ['Rent / budget', rent],
    ['Area', (m) => m.listing_locality || m.city],
    ['Campus distance', (_, d) => (d?.km == null ? 'Unknown' : d.km + ' km')],
    ['Deposit', (_, d) => (d?.deposit == null ? 'Unknown' : money(d.deposit))],
    ['Move-in', date],
    ['Housing', (m) => m.listing_room_type || 'Looking'],
    ...['sleep_schedule', 'cleanliness_level', 'guests', 'noise', 'chore_approach', 'cost_split_preference'].map(
      (key) =>
        [
          attributeLabel(key),
          (_: MatchListItem, d?: Preview) => (d?.scores[key] == null ? '—' : d.scores[key] + '%'),
        ] as [string, (m: MatchListItem, d?: Preview) => string],
    ),
  ]
  return (
    <>
      <div className="sticky top-[64px] z-20 flex items-center gap-2 rounded-2xl shadow-lg px-3 py-2 bg-cohab-ink text-cohab-bg mb-3">
        <span className="font-bold text-sm mr-auto">{items.length} of 3 selected</span>
        <button
          className="rounded-full text-sm font-bold bg-cohab-sun text-cohab-on-sun px-4 h-10 disabled:opacity-65"
          disabled={items.length < 2}
          onClick={() => set(true)}
        >
          Compare
        </button>
        <button aria-label="Clear selection" onClick={clear} className="size-10 grid place-items-center">
          <X size={18} />
        </button>
      </div>
      <Dialog
        open={open && items.length > 1}
        title="Compare roommates"
        onClose={() => set(false)}
        className="cohab-desktop:max-w-[960px]"
      >
        <p className="text-sm mt-1 mb-4">
          Costs are per person. Each habit shows the lower of your two scores. Hosts provide campus distances.
        </p>
        <div className="overflow-auto max-h-[61dvh] border border-cohab-border rounded-2xl">
          <table className="text-[13px] sm:text-sm text-left w-full border-separate border-spacing-0">
            <thead className="sticky top-0 z-10 bg-cohab-tint">
              <tr>
                <th className="bg-cohab-tint sticky left-0 px-2 sm:px-4 z-10">Compare</th>
                {items.map((m) => (
                  <th key={m.match_id} className="min-w-28 sm:min-w-40 p-2 sm:p-4 bg-cohab-tint align-top">
                    <div className="text-[24px] sm:text-[30px] tracking-tight text-cohab-ink leading-tight mb-1">
                      {scorePercent(m.combined_score)}%<span className="sr-only"> compatibility</span>
                    </div>
                    <Link
                      className="text-cohab-primary inline-flex gap-1 items-center [overflow-wrap:anywhere]"
                      to={'/matches/' + m.match_id}
                    >
                      {m.candidate_name}
                      <ArrowUpRight size={16} />
                    </Link>
                    <button
                      className="block text-xs font-medium py-2"
                      onClick={() => {
                        remove(m.match_id)
                        if (items.length === 2) set(false)
                      }}
                    >
                      Remove
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(([label, value]) => (
                <tr key={label}>
                  <th className="bg-cohab-card sticky left-0 p-2 sm:p-4 min-w-24 max-w-32 border-t border-cohab-border">
                    {label}
                  </th>
                  {items.map((m) => {
                    const text = value(m, info[m.match_id])
                    return (
                      <td key={m.match_id} className="border-t border-cohab-border p-2 sm:px-4 sm:py-3">
                        {text.endsWith('%') ? (
                          <div className="font-semibold">
                            {text}
                            <div className="bg-cohab-track h-1.5 rounded-full mt-1">
                              <div
                                style={{ width: text }}
                                className={cn(
                                  'h-full rounded-full',
                                  parseInt(text) >= 65 ? 'bg-cohab-primary' : 'bg-cohab-accent',
                                )}
                              />
                            </div>
                          </div>
                        ) : (
                          text
                        )}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs mt-2 sm:hidden">Swipe sideways to see all columns.</p>
      </Dialog>
    </>
  )
}

export function UndoPass() {
  const { state } = useLocation()
  const navigate = useNavigate()
  const client = useQueryClient()
  const undo = useMutation({
    mutationFn: () => api.post('/member/' + state.undo + '/undo'),
    onSuccess: () => {
      for (const key of ['matches', 'saved', 'match', 'me', 'feedback'])
        client.invalidateQueries({ queryKey: [key] })
      navigate('/matches', { replace: true })
    },
  })
  useEffect(() => {
    if (!state?.undo) return
    const t = window.setTimeout(
      () => navigate('/matches', { replace: true }),
      Math.max(0, state.until - Date.now()),
    )
    return () => window.clearTimeout(t)
  }, [navigate, state])
  if (!state?.undo) return null
  return (
    <div className="fixed bottom-24 cohab-desktop:bottom-6 z-40 inset-x-4 mx-auto flex items-center max-w-sm bg-cohab-ink text-cohab-bg p-3 rounded-2xl text-sm">
      <span className="mr-auto">{undo.isError ? 'Unable to restore this match.' : 'Match dismissed'}</span>
      <button
        disabled={undo.isPending}
        onClick={() => undo.mutate()}
        className="text-cohab-sun font-bold h-10 px-4"
      >
        Undo
      </button>
    </div>
  )
}
