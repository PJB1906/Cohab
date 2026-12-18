import { Gallery, Costs } from './DecisionTools'
import { android, feedback, site } from '@/android'
import { Assistant } from '@/components/Assistant'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { matchesApi } from '@/api/matches'
import { feedbackApi } from '@/api/feedback'
import { tasteApi } from '@/api/v2'
import { canChatWith } from '@/hooks/useThreads'
import { AppShell } from '@/components/AppShell'
import { Button, buttonVariants } from '@/components/ui/button'
import { ArrowRight, BadgeCheck, Check, Heart, House, MessageCircle, X } from 'lucide-react'
import { FactsGrid } from '@/components/FactsGrid'
import type { ChemistryRow } from '@/components/Chemistry'
import { attributeLabel } from '@/data/attributes'
import { ScoreRing } from '@/components/ScoreRing'
import { Avatar } from '@/components/ui/avatar'
import { HabitComparison } from './HabitComparison'
import { SafetyActions } from '@/features/safety/SafetyActions'
import { FeedbackDialog } from './FeedbackDialog'
import { RejectConfirmDialog } from './RejectConfirmDialog'
import { SaveToggle } from './SaveToggle'
import { scorePercent, scoreBand } from '@/lib/score'
import type { PendingFeedbackOut } from '@/api/types'

export function MatchDetail() {
  const { matchId } = useParams<{ matchId: string }>()
  const queryClient = useQueryClient()
  // Captured once, on click, rather than read live from `pendingHere` on
  // every render — the dialog's own onSuccess strips this match from the
  // ['feedback', 'pending'] cache, which would otherwise make `pendingHere`
  // go undefined and unmount the dialog before its "Thanks" success screen
  // ever painted (found live: the dialog vanished the instant Submit was
  // clicked, no success state visible).
  const [feedbackTarget, setFeedbackTarget] = useState<PendingFeedbackOut | null>(null)
  const [celebrate, setCelebrate] = useState(false)
  const [showReject, setShowReject] = useState(false)

  const { data, isLoading, error } = useQuery({
    queryKey: ['match', matchId],
    queryFn: () => matchesApi.explanation(matchId!),
    enabled: Boolean(matchId),
  })

  const { data: pending } = useQuery({
    queryKey: ['feedback', 'pending'],
    queryFn: () => feedbackApi.pending(),
  })
  const pendingHere = pending?.find((p) => p.match_id === matchId)

  // Shown under the actions after a yes, so the learning is visible where the
  // decision is made, not only on the list page.
  const { data: taste } = useQuery({ queryKey: ['me', 'taste'], queryFn: tasteApi.get, staleTime: 30_000 })

  const interestMutation = useMutation({
    mutationFn: () => matchesApi.expressInterest(matchId!),
    onSuccess: (res) => {
      feedback()
      if (res.state === 'mutual') setCelebrate(true)
      queryClient.setQueryData(['match', matchId], (prev: typeof data) =>
        prev ? { ...prev, state: res.state, you_expressed_interest: true } : prev,
      )
      // Each decision refits your taste model; the list order may change.
      queryClient.invalidateQueries({ queryKey: ['me', 'taste'] })
      queryClient.invalidateQueries({ queryKey: ['matches'] })
      queryClient.invalidateQueries({ queryKey: ['threads'] })
      queryClient.invalidateQueries({ queryKey: ['saved'] })
    },
  })

  const confirmMoveInMutation = useMutation({
    mutationFn: () => matchesApi.confirmMoveIn(matchId!),
    onSuccess: (res) => {
      queryClient.setQueryData(['match', matchId], (prev: typeof data) =>
        prev ? { ...prev, state: res.state } : prev,
      )
      queryClient.invalidateQueries({ queryKey: ['feedback', 'pending'] })
    },
  })

  if (isLoading) {
    return (
      <AppShell>
        <div className="max-w-2xl cohab-desktop:max-w-[1200px] mx-auto px-4 cohab-desktop:px-8 py-10 text-cohab-muted">
          Loading…
        </div>
      </AppShell>
    )
  }

  if (error || !data) {
    return (
      <AppShell>
        <div className="max-w-md mx-auto px-4 py-12 text-center">
          <p className="text-[15px] font-medium mb-1.5">This match isn't available</p>
          <p className="text-[13.5px] text-cohab-muted mb-5">
            The link may be old, or the match has ended or been removed.
          </p>
          <Link to="/matches" className="text-cohab-primary font-medium text-[14px]">
            Back to your matches
          </Link>
        </div>
      </AppShell>
    )
  }

  const pct = scorePercent(data.combined_score)
  const band = scoreBand(pct)
  const towards = scorePercent(data.score_towards_candidate)
  const from = scorePercent(data.score_from_candidate)
  const alreadyInterested = data.you_expressed_interest
  const canChat = canChatWith(data.state)
  const canConfirmMoveIn = data.state === 'contact_shared'
  const canReject = ['suggested', 'viewed', 'interested', 'mutual', 'chatting', 'contact_shared'].includes(
    data.state,
  )

  const actionFailed = confirmMoveInMutation.isError || interestMutation.isError
  const captionText = canConfirmMoveIn
    ? "Once you've both moved in, confirm here — we'll check in on how it's going."
    : canChat
      ? 'You both expressed interest.'
      : alreadyInterested && taste
        ? taste.active
          ? `Interest sent. Your list is re-ranked from your ${taste.decisions} decisions.`
          : `Interest sent. Your list learned from this: ${taste.decisions} of ${taste.decisions + taste.needed} decisions.`
        : 'Chat opens when you both express interest.'

  const availableDate = data.listing
    ? new Date(data.listing.available_from + 'T00:00:00').toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : ''
  const firstName = data.candidate_name.split(' ')[0]
  const chemistryRows: ChemistryRow[] = Object.entries(data.breakdown)
    .map(([attr, cell]) => ({
      key: attr,
      label: attributeLabel(attr),
      you: cell.sim_a,
      them: cell.sim_b,
    }))
    .sort((x, y) => Math.min(x.you, x.them) - Math.min(y.you, y.them))

  return (
    <AppShell hideBottomNav>
      {/* Mobile header bar */}
      <div className="cohab-desktop:hidden flex-none h-11 px-1 flex items-center justify-between border-b border-cohab-border-soft">
        <Link
          to="/matches"
          aria-label="All matches"
          className="w-11 h-11 flex items-center justify-center text-cohab-ink text-[22px]"
        >
          ←
        </Link>
        <span className="text-[15px] font-semibold text-cohab-ink truncate px-2">{data.candidate_name}</span>
        <SafetyActions userId={data.candidate_id} userName={data.candidate_name} />
      </div>

      <div className="max-w-2xl cohab-desktop:max-w-[1200px] mx-auto px-4 cohab-desktop:px-8 py-4 cohab-desktop:py-7 pb-[calc(172px+env(safe-area-inset-bottom))] cohab-desktop:pb-16">
        <Link
          to="/matches"
          className="hidden cohab-desktop:inline-block text-[13px] font-medium text-cohab-primary mb-[22px]"
        >
          ← All matches
        </Link>

        {pendingHere && (
          <div className="mt-1 cohab-desktop:mt-0 mb-4 bg-cohab-tint border border-cohab-primary rounded-2xl p-4 flex items-center justify-between gap-3">
            <p className="text-[13.5px] text-cohab-ink">How did it go with {data.candidate_name}?</p>
            <Button onClick={() => setFeedbackTarget(pendingHere)} className="flex-none">
              Give feedback
            </Button>
          </div>
        )}

        <section
          className={
            'surface rounded-[22px] overflow-hidden grid ' +
            (data.listing?.photos.length ? 'cohab-desktop:grid-cols-[1.1fr_1fr]' : '')
          }
        >
          {data.listing?.photos.length ? <Gallery key={matchId} hero photos={data.listing.photos} /> : null}
          <div className="p-5 sm:p-7 cohab-desktop:p-8 min-w-0">
            <div className="flex gap-3 items-start">
              <Avatar name={data.candidate_name} src={data.candidate_avatar_url} size={52} className="shrink-0" />
              <div className="flex-1 min-w-0">
                <span className="flex items-center gap-1.5 font-medium text-xs text-cohab-muted">
                  <BadgeCheck className="text-cohab-primary" size={16} aria-hidden />
                  Verified student
                </span>
                <h1 className="text-2xl sm:text-3xl leading-tight font-extrabold mt-1 [overflow-wrap:anywhere]">
                  {data.candidate_name}
                </h1>
                {data.candidate_course && (
                  <p className="text-sm mt-1 text-cohab-muted break-words">{data.candidate_course}</p>
                )}
              </div>
              <SaveToggle
                matchId={matchId!}
                className="size-11 shrink-0 border border-cohab-border bg-cohab-card text-cohab-ink rounded-full"
              />
            </div>
            {data.listing && (
              <div className="mt-5">
                <p className="font-semibold text-base [overflow-wrap:anywhere]">
                  {data.listing.room_type === 'private' ? 'Private' : 'Shared'} room in {data.listing.locality}
                </p>
                <p className="text-sm mt-1">
                  ₹{data.listing.rent_per_person.toLocaleString('en-IN')} per month · Available {availableDate}
                </p>
                {!data.listing.photos.length && (
                  <p className="text-sm text-cohab-muted mt-1">No room photos yet.</p>
                )}
              </div>
            )}
            <div className="flex gap-4 items-center mt-5 py-5 border-t border-cohab-border-soft">
              <ScoreRing pct={pct} size={72} stroke={6}>
                <strong className="text-xl tabular-nums">{pct}%</strong>
              </ScoreRing>
              <div>
                <h2 className="font-bold text-lg">{band} match</h2>
                <p className="text-sm mt-1">
                  They suit you {towards}%. You suit them {from}%.
                </p>
                <p className="text-xs mt-1 text-cohab-muted">Based on your answers when you first matched.</p>
              </div>
            </div>
            <div className="hidden cohab-desktop:flex flex-col gap-2.5">
              {canConfirmMoveIn && (
                <button
                  type="button"
                  onClick={() => confirmMoveInMutation.mutate()}
                  disabled={confirmMoveInMutation.isPending}
                  className={buttonVariants({ variant: 'sun', className: 'w-full' })}
                >
                  <House className="size-4" aria-hidden />
                  Confirm move-in
                </button>
              )}
              {canChat ? (
                <Link to={`/matches/${matchId}/chat`} className={buttonVariants({ className: 'w-full' })}>
                  <MessageCircle className="size-4" aria-hidden />
                  Open chat
                  <ArrowRight
                    className="size-4 -mr-1 transition-transform duration-200 group-hover/btn:translate-x-1"
                    aria-hidden
                  />
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => interestMutation.mutate()}
                  disabled={alreadyInterested || interestMutation.isPending}
                  className={buttonVariants({ className: 'w-full' })}
                >
                  <Heart className={alreadyInterested ? 'size-4 fill-current' : 'size-4'} aria-hidden />
                  {alreadyInterested ? 'Interest sent' : "I'm interested"}
                </button>
              )}
              {canReject && (
                <button
                  type="button"
                  onClick={() => setShowReject(true)}
                  className={buttonVariants({ variant: 'secondary' })}
                >
                  <X className="size-4" aria-hidden />
                  Not for me
                </button>
              )}
              {actionFailed && (
                <p role="alert" className="text-sm text-cohab-accent">
                  Couldn’t save your decision. Please try again.
                </p>
              )}
              <p className="text-xs text-cohab-muted mt-1 text-center">{captionText}</p>
            </div>
          </div>
        </section>

        {celebrate && (
          <div
            role="status"
            className="match-celebration p-5 bg-cohab-sun text-cohab-on-sun rounded-2xl mt-4 flex flex-wrap items-center gap-4"
          >
            <strong>It’s mutual! You and {firstName} can chat now.</strong>
            <Link className="underline font-bold" to={'/matches/' + matchId + '/chat'}>
              Say hello
            </Link>
          </div>
        )}
        {/* Listing card */}
        {data.listing && (
          <section className="surface rounded-[22px] p-5 cohab-desktop:p-8 mt-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h2 className="text-2xl font-bold">Room details</h2>
              {android && <button className="text-sm font-semibold text-cohab-primary min-h-11" onClick={async () => {
                const listing = data.listing!
                const { Share } = await import('@capacitor/share')
                await Share.share({
                  title: 'Room on Cohab',
                  text: (listing.room_type === 'private' ? 'Private' : 'Shared') + ' room in ' +
                    listing.locality + ' · ₹' + listing.rent_per_person.toLocaleString('en-IN') + ' per month. Find roommates on Cohab.',
                  url: site,
                }).catch(() => {})
              }}>Share room details</button>}
            </div>
            {data.listing.verified && (
              <p className="text-sm font-bold text-cohab-primary mb-2">Listing reviewed</p>
            )}
            {data.listing.description && (
              <p className="text-base mb-4 whitespace-pre-line break-words">{data.listing.description}</p>
            )}
            {data.listing.campus_km != null && (
              <p className="text-sm mb-3">About {data.listing.campus_km} km from campus · reported by the host</p>
            )}
            <Costs monthly={data.listing.rent_per_person} deposit={data.listing.deposit} />
            <div className="h-4" />
            <FactsGrid
              columns={2}
              className="cohab-desktop:hidden"
              items={[
                { label: 'Rent', value: `₹${data.listing.rent_per_person.toLocaleString('en-IN')}/mo` },
                { label: 'Deposit', value: `₹${data.listing.deposit.toLocaleString('en-IN')}` },
                { label: 'Room', value: data.listing.room_type === 'private' ? 'Private' : 'Shared' },
                { label: 'Available', value: availableDate },
              ]}
            />
            <FactsGrid
              columns={4}
              className="hidden cohab-desktop:grid"
              items={[
                { label: 'Rent', value: `₹${data.listing.rent_per_person.toLocaleString('en-IN')}/mo` },
                { label: 'Deposit', value: `₹${data.listing.deposit.toLocaleString('en-IN')}` },
                { label: 'Room', value: data.listing.room_type === 'private' ? 'Private' : 'Shared' },
                { label: 'Available', value: availableDate },
              ]}
            />

            {data.listing.amenities.length > 0 && (
              <div className="flex flex-wrap gap-1.5 cohab-desktop:gap-2 mt-4">
                {data.listing.amenities.map((a) => (
                  <span
                    key={a}
                    className="text-[12.5px] cohab-desktop:text-xs text-cohab-ink border border-cohab-border rounded-[10px] cohab-desktop:rounded-lg px-2.5 py-1.5"
                  >
                    {a}
                  </span>
                ))}
              </div>
            )}
          </section>
        )}

        <section className="surface rounded-[22px] p-5 cohab-desktop:p-8 mt-4">
          <div className="flex justify-between items-center flex-wrap gap-2">
            <h2 className="text-2xl font-bold">Living together</h2>
            <Assistant task="summary" mid={matchId} />
          </div>
          {(data.agreements.length > 0 || data.divergence) && (
            <div className="grid gap-5 mt-4 sm:grid-cols-2">
              {data.agreements.length > 0 && (
                <div>
                  <h3 className="font-semibold mb-2">Where you agree</h3>
                  <ul className="space-y-2">
                    {data.agreements.map((card) => (
                      <li className="flex items-start text-sm gap-2" key={card.attribute}>
                        <Check size={16} className="shrink-0 text-cohab-good mt-0.5" aria-hidden />
                        {card.text}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {data.divergence && (
                <div className="bg-cohab-bg rounded-2xl p-4">
                  <h3 className="font-semibold mb-2 flex items-center gap-2">
                    <MessageCircle size={16} aria-hidden />
                    Worth discussing
                  </h3>
                  <p className="text-sm">{data.divergence.text}</p>
                </div>
              )}
            </div>
          )}
          <HabitComparison rows={chemistryRows} name={firstName} />
        </section>

        {/* Desktop footer — mockup's separate Report/Block links collapse to the
            shared SafetyActions trigger + modal (out of scope to rewrite here) */}
        <div className="hidden cohab-desktop:flex items-center gap-4 mt-4">
          <SafetyActions userId={data.candidate_id} userName={data.candidate_name} />
        </div>
      </div>

      {/* Mobile sticky footer */}
      <div className="cohab-desktop:hidden fixed z-30 bottom-0 inset-x-0 bg-cohab-card border-t border-cohab-border pb-[env(safe-area-inset-bottom)]">
        <div className="max-w-2xl mx-auto px-3 py-3 flex flex-col gap-2">
          <div className="flex gap-2">
            {canReject && (
              <Button
                variant="secondary"
                className="px-3 text-[13px] sm:text-sm"
                onClick={() => setShowReject(true)}
              >
                Not for me
              </Button>
            )}
            {canChat ? (
              <Link
                to={`/matches/${matchId}/chat`}
                className={buttonVariants({ className: 'flex-1 px-3 text-[13px] sm:text-sm' })}
              >
                <MessageCircle className="size-4" aria-hidden /> Open chat
              </Link>
            ) : (
              <Button
                onClick={() => interestMutation.mutate()}
                disabled={alreadyInterested || interestMutation.isPending}
                className="flex-1 px-3 text-[13px] sm:text-sm"
              >
                {alreadyInterested ? 'Interest sent' : 'Express interest'}
              </Button>
            )}
          </div>
          {canConfirmMoveIn && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => confirmMoveInMutation.mutate()}
              disabled={confirmMoveInMutation.isPending}
            >
              <House className="size-4" aria-hidden /> Confirm move-in
            </Button>
          )}
          {actionFailed && (
            <p role="alert" className="text-sm text-cohab-accent text-center">
              Couldn’t save your decision. Please try again.
            </p>
          )}
          <p className="text-xs leading-snug text-cohab-muted text-center">{captionText}</p>
        </div>
      </div>

      {feedbackTarget && (
        <FeedbackDialog
          matchId={feedbackTarget.match_id}
          otherUserName={data.candidate_name}
          state={feedbackTarget.state as 'cohabiting' | 'rejected'}
          onClose={() => setFeedbackTarget(null)}
        />
      )}
      {showReject && (
        <RejectConfirmDialog
          reversible={['suggested', 'viewed', 'interested'].includes(data.state)}
          matchId={matchId!}
          candidateId={data.candidate_id}
          candidateName={data.candidate_name}
          onClose={() => setShowReject(false)}
        />
      )}
    </AppShell>
  )
}
