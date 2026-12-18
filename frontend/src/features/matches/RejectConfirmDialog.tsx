import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { matchesApi, type RejectionReason } from '@/api/matches'
import { OptionPill } from '@/components/OptionPill'
import { ApiError } from '@/api/client'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import type { MatchListItem } from '@/api/types'

const REASONS: [RejectionReason, string][] = [
  ['lifestyle', 'Lifestyle'],
  ['schedule', 'Schedule'],
  ['budget', 'Budget'],
  ['location', 'Location'],
  ['found_elsewhere', 'Found a place'],
  ['not_interested', 'Just not a fit'],
  ['safety', 'Felt unsafe'],
  ['other', 'Other'],
]

/** PRD §8.2's "Viewed -> Rejected: dismisses" / "Chatting -> Rejected: either
 * withdraws" — confirmed before firing, same reasoning as BlockConfirmDialog:
 * a one-sided action the other person won't see coming (unlike blocking,
 * this doesn't prevent a future match, but it does end the current one). */
export function RejectConfirmDialog({
  matchId,
  candidateId,
  reversible,
  candidateName,
  onClose,
}: {
  matchId: string
  candidateId: string
  reversible?: boolean
  candidateName: string
  onClose: () => void
}) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [reason, setReason] = useState<RejectionReason | null>(null)

  const mutation = useMutation({
    mutationFn: () => matchesApi.reject(matchId, reason ?? undefined),
    onSuccess: () => {
      queryClient.setQueryData<MatchListItem[]>(['matches'], (prev) =>
        prev?.filter((m) => m.candidate_id !== candidateId),
      )
      queryClient.invalidateQueries({ queryKey: ['matches'] })
      queryClient.invalidateQueries({ queryKey: ['me', 'taste'] })
      queryClient.invalidateQueries({ queryKey: ['threads'] })
      queryClient.invalidateQueries({ queryKey: ['saved'] })
      navigate('/matches', {replace:true, state: reversible && reason !== 'safety' ? {undo:matchId, until:Date.now()+29000} : null})
    },
  })

  return (
    <Dialog
      open
      onClose={onClose}
      title={`Not going ahead with ${candidateName}?`}
      className="cohab-desktop:max-w-[440px]"
    >
      <p className="text-[14px] cohab-desktop:text-[13.5px] leading-[1.55] text-cohab-muted mb-4">
        {reversible && reason!=='safety' ? 'This removes the match for both of you. You can undo it for a few seconds.' : 'This ends the match and closes the conversation for both of you.'}
      </p>
      <p className="text-[12.5px] font-medium text-cohab-ink mb-2">Why? (optional, never shown to them)</p>
      <div className="flex flex-wrap gap-2 mb-6">
        {REASONS.map(([value, label]) => (
          <OptionPill
            key={value}
            selected={reason === value}
            onClick={() => setReason(reason === value ? null : value)}
            className="w-auto min-h-9 px-3 py-2 text-[13px]"
          >
            {label}
          </OptionPill>
        ))}
      </div>
      {mutation.isError && (
        <p className="text-[13px] text-cohab-accent mb-3">
          {mutation.error instanceof ApiError ? mutation.error.message : 'Could not update this match.'}
        </p>
      )}
      {/* The pass is only sent by this button. It used to be faint red text
          under a full-size "Keep the match", so a reason chip could be
          mistaken for the action and the dialog closed with nothing sent. */}
      <div className="flex flex-col gap-2.5">
        <Button
          variant="destructive"
          onClick={() => mutation.mutate()}
          loading={mutation.isPending}
          className="w-full"
        >
          Not going ahead
        </Button>
        <Button variant="secondary" onClick={onClose} className="w-full">
          Keep the match
        </Button>
        <p className="text-[12px] text-cohab-subtle text-center mt-1">Your list learns from every pass.</p>
      </div>
    </Dialog>
  )
}
