import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { BookOpen, ChefHat, Home, Users, Check, ArrowUpRight } from 'lucide-react'
import { AppShell } from '@/components/AppShell'
import { PageBanner } from '@/components/PageBanner'
import { Button } from '@/components/ui/button'
import { api } from '@/api/client'

type Peer = { name: string; thread: string }
type Club = {
  key: string
  name: string
  question: string
  options: string[]
  joined: boolean
  count: number
  vote: number | null
  totals: number[]
  friends: Peer[]
}
type Group = {
  size: number
  key: string
  minimum: number
  maximum: number
  peers: Peer[]
  fit: number
  chosen: boolean
  votes: number
}
type Dashboard = { institution: string; clubs: Club[]; groups: boolean; selected: boolean; suggestions: Group[] }
const money = (value: number) => '₹' + value.toLocaleString('en-IN')
function Peers({ people }: { people: Peer[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {people.map((p) => (
        <Link
          key={p.thread}
          to={'/matches/' + p.thread + '/chat'}
          className="inline-flex items-center gap-1 rounded-full px-3 min-h-10 bg-cohab-tint font-bold text-sm text-cohab-primary break-all"
        >
          {p.name}
          <ArrowUpRight size={15} />
        </Link>
      ))}
    </div>
  )
}

export function Campus() {
  const qc = useQueryClient()
  const [size, setSize] = useState(3)
  const { data, isError, refetch } = useQuery({
    queryKey: ['campus'],
    queryFn: () => api.get<Dashboard>('/campus'),
    refetchInterval: 30000,
  })
  const change = useMutation({
    mutationFn: (body: object) => api.put<Dashboard>('/campus', body),
    onSuccess: (d) => qc.setQueryData(['campus'], d),
  })
  const send = (action: string, key?: string, vote?: number | null) => change.mutate({ action, key, vote })
  const busy = change.isPending
  const groups = data?.suggestions.filter((g) => g.size === size) ?? []
  return (
    <AppShell>
      <div className="max-w-[1140px] mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5">
        <PageBanner size="sm" title="Campus" label={data?.institution} photo="/photos/friends-outdoors.webp">
          <p className="text-sm text-white">
            Meet other students through shared interests and plan a home together.
          </p>
        </PageBanner>
        {isError ? (
          <button onClick={() => refetch()}>Campus unavailable. Try again</button>
        ) : !data ? (
          <p role="status">Loading campus…</p>
        ) : (
          <>
            {change.isError && (
              <p role="alert" className="text-cohab-accent">
                {change.error.message}
              </p>
            )}
            <div className="grid gap-5 items-start md:grid-cols-[1.12fr_1fr]">
              <section>
                <h2 className="text-2xl font-bold tracking-tight">Communities</h2>
                <p className="text-sm mt-1 mb-4">
                  Join a poll at your institution. Only mutual matches in the same community see your name. Votes
                  appear as totals.
                </p>
                <div className="grid gap-3">
                  {data.clubs.map((club, i) => {
                    const Icon = [BookOpen, ChefHat, Home][i]
                    const total = club.totals.reduce((sum, n) => sum + n, 0)
                    return (
                      <article className="surface p-4 sm:p-5 rounded-[22px]" key={club.key}>
                        <div className="flex flex-wrap gap-3 items-center">
                          <span className="size-11 rounded-2xl grid place-items-center bg-cohab-tint text-cohab-primary">
                            <Icon size={22} />
                          </span>
                          <div className="flex-1">
                            <h3 className="font-bold text-lg leading-tight">{club.name}</h3>
                            <p className="text-sm">
                              {club.count} {club.count === 1 ? 'member' : 'members'}
                            </p>
                          </div>
                          <Button
                            size="sm"
                            variant={club.joined ? 'secondary' : 'primary'}
                            disabled={busy}
                            aria-label={(club.joined ? 'Leave ' : 'Join ') + club.name}
                            onClick={() => send(club.joined ? 'leave' : 'join', club.key)}
                          >
                            {club.joined ? 'Leave' : 'Join'}
                          </Button>
                        </div>
                        <p className="mt-4 text-sm font-semibold">{club.question}</p>
                        {club.joined && (
                          <div className="mt-3 space-y-2">
                            {club.options.map((o, j) => (
                              <button
                                key={o}
                                aria-pressed={club.vote === j}
                                disabled={busy}
                                className="relative isolate w-full text-left flex items-center gap-2 border border-cohab-border rounded-xl overflow-hidden min-h-11 px-3 text-sm aria-pressed:border-cohab-primary"
                                onClick={() => send('vote', club.key, club.vote === j ? null : j)}
                              >
                                <span
                                  aria-hidden
                                  className="absolute -z-10 inset-y-0 left-0 bg-cohab-tint"
                                  style={{ width: (100 * club.totals[j]) / (total || 1) + '%' }}
                                />
                                {club.vote === j && <Check size={16} className="text-cohab-primary" />}
                                {o}
                                <b className="ml-auto">{club.totals[j]}</b>
                              </button>
                            ))}
                            <p className="text-xs">
                              {total} {total === 1 ? 'vote' : 'votes'} · Select again to undo
                            </p>
                            {!!club.friends.length && (
                              <>
                                <h4 className="pt-3 font-semibold text-sm">Your matches here</h4>
                                <Peers people={club.friends} />
                              </>
                            )}
                          </div>
                        )}
                      </article>
                    )
                  })}
                </div>
              </section>
              <section className="surface p-4 sm:p-6 rounded-[22px]">
                <div className="flex items-center gap-2 mb-2">
                  <Users className="text-cohab-primary" />
                  <h2 className="font-bold text-2xl tracking-tight">Group matches</h2>
                </div>
                <p className="text-sm mb-4">
                  Find a group of three or four on campus. Everyone must opt in, match mutually with each other and
                  still meet each other’s deal-breakers.
                </p>
                {!data.groups ? (
                  <>
                    <p className="text-sm mb-4">
                      Suggested groups see your name, shared budget, lowest pair score and how many people have
                      chosen the group.
                    </p>
                    <Button onClick={() => send('enable')} disabled={busy}>
                      Find my group
                    </Button>
                  </>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center gap-2">
                      {[3, 4].map((n) => (
                        <button
                          key={n}
                          aria-pressed={size === n}
                          onClick={() => setSize(n)}
                          className="rounded-full px-4 min-h-11 font-bold text-sm border border-cohab-border aria-pressed:bg-cohab-fill aria-pressed:text-cohab-on-fill"
                        >
                          {n} people
                        </button>
                      ))}
                    </div>
                    {data.selected && (
                      <button
                        className="text-sm font-bold underline py-3"
                        disabled={busy}
                        onClick={() => send('withdraw')}
                      >
                        Withdraw my group choice
                      </button>
                    )}
                    {!groups.length && (
                      <div className="rounded-2xl bg-cohab-row-tint p-5 mt-4 text-sm">
                        <h3 className="text-base font-bold mb-2">No group of {size} yet</h3>
                        <p>Keep meeting people. You’ll see suggestions here when everyone is eligible.</p>
                        <Link className="block mt-3 text-cohab-primary font-bold" to="/matches">
                          Browse matches →
                        </Link>
                      </div>
                    )}
                    {groups.map((g) => (
                      <article key={g.key} className="mt-4 border-t border-cohab-border pt-4 space-y-3 text-sm">
                        <h3 className="font-bold text-base">
                          {g.votes === g.size ? 'Everyone agreed' : g.votes + ' of ' + g.size + ' interested'}
                        </h3>
                        <Peers people={g.peers} />
                        <p>
                          <strong>{g.fit}%</strong> lowest pair score · {money(g.minimum)}
                          {g.minimum !== g.maximum ? ' – ' + money(g.maximum) : ''} each per month
                        </p>
                        {g.chosen ? (
                          <p className="text-cohab-primary font-bold">Your choice · Plan in your chats</p>
                        ) : (
                          <Button size="sm" disabled={busy} onClick={() => send('choose', g.key)}>
                            {data.selected ? 'Switch to this group' : 'Choose this group'}
                          </Button>
                        )}
                      </article>
                    ))}
                    <button
                      className="mt-4 text-sm font-bold min-h-11 underline"
                      disabled={busy}
                      onClick={() => send('disable')}
                    >
                      Leave group matching
                    </button>
                  </>
                )}
              </section>
            </div>
          </>
        )}
      </div>
    </AppShell>
  )
}
