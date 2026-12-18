import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Assistant } from '@/components/Assistant'
import { attributeLabel } from '@/data/attributes'
import { ChipPill } from '@/components/OptionPill'
import { cardHeading, icebreakers, type Plan } from './planningTools'

type Room = { area: string; date: string; room: string; rent: number }
const discussion = {
  budget: 'Rent, deposit and bills',
  guests: 'Guests and overnight stays',
  quiet: 'Study hours and noise',
  chores: 'Cleaning and shared spaces',
  move: 'Move-in dates',
}
const safety = {
  public: 'Choose a public first meeting in daylight',
  friend: 'Tell a friend where you’ll be',
  payment: 'Visit and verify the room before paying',
}

export function Planning({ mid, draft }: { mid: string; draft: (s: string) => void }) {
  const [view, set] = useState('Discuss')
  const [time, choose] = useState('')
  const [area, filter] = useState('')
  const client = useQueryClient()
  const key = ['chat', mid, 'plan']
  const url = '/member/' + mid
  const { data: p, isError } = useQuery({
    queryKey: key,
    queryFn: () => api.get<Plan>(url + '/plan'),
    refetchInterval: 6000,
  })
  const change = useMutation({
    mutationFn: (body: object) => api.put<Plan>(url + '/plan', body),
    onSuccess: (updated) => {
      client.setQueryData(key, updated)
      choose('')
    },
  })
  const team = !!(p?.mine.team && p.theirs.team)
  const rooms = useQuery({
    queryKey: ['chat', mid, 'rooms'],
    queryFn: () => api.get<Room[]>(url + '/rooms'),
    enabled: team && view === 'Search together',
    gcTime: 0,
  })
  if (!p || isError) return <p role="status">{isError ? 'This plan isn’t available.' : 'Loading plan…'}</p>
  const tabs = ['Discuss', 'Viewings', 'Checklist', 'House rules', ...(p.eligible ? ['Search together'] : [])]
  const checkboxes = (options: Record<string, string>) =>
    Object.entries(options).map(([k, label]) => (
      <label key={k} className="flex items-center gap-3 py-3 border-b border-cohab-border">
        <input
          className="size-5 accent-cohab-primary shrink-0"
          type="checkbox"
          checked={
            change.isPending && (change.variables as { key?: string })?.key === k ? !p.mine[k] : !!p.mine[k]
          }
          disabled={change.isPending}
          onChange={(e) => change.mutate({ key: k, selected: e.target.checked })}
        />
        <span>
          {label}
          <small className="block text-cohab-muted">
            {p.theirs[k] ? (p.mine[k] ? 'Both checked' : 'They checked this') : 'Waiting for them'}
          </small>
        </span>
      </label>
    ))
  const results = rooms.data?.filter((r) => r.area.toLowerCase().includes(area.trim().toLowerCase()))
  return (
    <div className="text-sm space-y-4">
      <div className="flex flex-wrap gap-1.5">
        {tabs.map((t) => (
          <ChipPill key={t} selected={view === t} onClick={() => set(t)}>
            {t}
          </ChipPill>
        ))}
      </div>
      <p className="text-xs">You both see your selections here. Drafts only go into chat after you send them.</p>
      {view === 'Discuss' && (
        <>
          <h3 className="font-bold text-lg">Start a conversation</h3>
          {icebreakers(p).map((s) => (
            <button
              className="text-left p-3 w-full border border-cohab-border rounded-xl hover:bg-cohab-tint"
              key={s}
              onClick={() => draft(s)}
            >
              {s}
            </button>
          ))}
          <div className="rounded-2xl bg-cohab-tint p-4">
            <strong className="text-xl text-cohab-primary">{p.fit}% compatibility</strong>
            <p className="my-2">{p.habits.map(attributeLabel).join(' · ')}</p>
            <Button size="sm" onClick={() => draft(cardHeading(p) + 'What would you like to discuss first?')}>
              Add card to message
            </Button>
          </div>
          <Assistant task="coach" mid={mid} onDraft={draft} />
        </>
      )}
      {view === 'Checklist' && (
        <div>
          <h3 className="font-bold text-lg">Before committing</h3>
          {checkboxes(discussion)}
          <h3 className="font-bold text-lg mt-4">First meeting</h3>
          {checkboxes(safety)}
        </div>
      )}
      {view === 'Viewings' && (
        <>
          <h3 className="font-bold text-lg">Plan a viewing</h3>
          <p>Times use your device’s time zone. A time is confirmed when you both select it.</p>
          {p.slots.map((slot) => {
            const mine = p.mine.slots?.includes(slot),
              theirs = p.theirs.slots?.includes(slot)
            return (
              <button
                className="text-left w-full rounded-xl border border-cohab-border p-3 aria-pressed:bg-cohab-tint"
                aria-pressed={!!mine}
                disabled={change.isPending}
                key={slot}
                onClick={() => change.mutate({ key: 'slots', slot, selected: !mine })}
              >
                <b>{new Date(slot).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</b>
                <span className="block mt-1 text-cohab-primary">
                  {mine
                    ? theirs
                      ? 'Confirmed · Withdraw'
                      : 'Proposed · Withdraw'
                    : 'They proposed this · Accept'}
                </span>
              </button>
            )
          })}
          <label className="block">
            Propose a time
            <Input
              type="datetime-local"
              value={time}
              className="min-w-0"
              onChange={(e) => choose(e.target.value)}
            />
          </label>
          <Button
            disabled={!time || change.isPending}
            onClick={() => change.mutate({ key: 'slots', slot: new Date(time).toISOString(), selected: true })}
          >
            Propose time
          </Button>
        </>
      )}
      {view === 'House rules' && (
        <>
          <p>Choose a rule or tap again to clear it. Only agreements appear in the draft.</p>
          {Object.entries(p.terms).map(([k, choices]) => (
            <div key={k}>
              <div className="flex gap-2 flex-wrap">
                {choices.map((choice, i) => (
                  <ChipPill
                    key={choice}
                    selected={p.mine[k] === i}
                    onClick={() => change.mutate({ key: k, choice: p.mine[k] === i ? null : i })}
                  >
                    {choice}
                  </ChipPill>
                ))}
              </div>
              <p className="text-xs mt-1">
                {typeof p.theirs[k] === 'number'
                  ? 'Their choice · ' + choices[p.theirs[k] as number]
                  : 'They haven’t chosen yet'}
              </p>
            </div>
          ))}
          {p.agreed.length > 0 && (
            <div className="space-y-2 p-4 bg-cohab-tint rounded-xl">
              <strong>Agreed together</strong>
              {p.agreed.map((s) => (
                <p key={s}>✓ {s}</p>
              ))}
              <Button size="sm" onClick={() => draft('Our house rules\n' + p.agreed.join('\n'))}>
                Add to message
              </Button>
              <Assistant task="agreement" mid={mid} onDraft={draft} />
            </div>
          )}
        </>
      )}
      {view === 'Search together' && p.eligible && (
        <>
          <h3 className="font-bold text-lg">Find a place together</h3>
          <p>
            Join to see rooms that pass both your matching filters. You can leave at any time. Check that each host
            can accommodate two people.
          </p>
          <Button
            variant={p.mine.team ? 'secondary' : 'primary'}
            disabled={change.isPending}
            onClick={() => change.mutate({ key: 'team', selected: !p.mine.team })}
          >
            {p.mine.team ? 'Leave shared search' : 'Join shared search'}
          </Button>
          {!team && (
            <p>
              {p.theirs.team
                ? 'They’ve joined. Join to see rooms.'
                : p.mine.team
                  ? 'Waiting for them to join.'
                  : 'Both of you need to join.'}
            </p>
          )}
          {team && (
            <>
              <Input
                aria-label="Filter shared rooms"
                placeholder="Search neighbourhoods"
                value={area}
                onChange={(e) => filter(e.target.value)}
              />
              <p>
                {rooms.isError
                  ? 'Unable to load rooms.'
                  : results
                    ? results.length + ' eligible listings'
                    : 'Checking both sets of preferences…'}
              </p>
              {results?.map((r, i) => (
                <button
                  key={i}
                  className="text-left w-full border border-cohab-border p-3 rounded-xl"
                  onClick={() =>
                    draft(
                      'Should we look at the ' +
                        r.room +
                        ' room in ' +
                        r.area +
                        ' for ₹' +
                        r.rent +
                        ' per person, available ' +
                        r.date +
                        '?',
                    )
                  }
                >
                  <b>
                    {r.area} · ₹{r.rent.toLocaleString('en-IN')}
                  </b>
                  <p>
                    {r.room} · {r.date} · Discuss →
                  </p>
                </button>
              ))}
            </>
          )}
        </>
      )}
      {change.error && (
        <p className="text-cohab-accent" role="alert">
          {change.error.message}
        </p>
      )}
    </div>
  )
}
