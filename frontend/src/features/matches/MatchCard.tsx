import { memo, useState } from 'react'
import { Pick, Note, Trust, Breakdown, Gallery, Costs } from './DecisionTools'
import { summary, type Preview } from './previews'
import { Dialog } from '@/components/ui/dialog'
import { Link } from 'react-router-dom'
import { isGeneratedAvatar } from '@/components/ui/avatar'
import { ArrowUpRight, Check, MessageCircle, MapPin } from 'lucide-react'
import { canChatWith } from '@/hooks/useThreads'
import { coarsePointer } from '@/lib/motion'
import { ScoreRing } from '@/components/ScoreRing'
import { SaveToggle } from './SaveToggle'
import { TierBadge } from './MatchInsightsPanel'
import { scorePercent, scoreBand, BAND_COLOR } from '@/lib/score'
import { identity } from '@/lib/identity'
import type { MatchListItem } from '@/api/types'

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('')
}

/** Identity tile. A real uploaded photo fills it; otherwise the initials sit
 * on a colour keyed to the person's name. Never a stock face: these are real
 * members, and a borrowed photo would misrepresent them. */
function Portrait({ item }: { item: MatchListItem }) {
  const photo = item.avatar_url && !isGeneratedAvatar(item.avatar_url) ? item.avatar_url : null
  const id = identity(item.candidate_name)
  return (
    <div
      aria-hidden
      className="shrink-0 size-12 sm:size-[62px] rounded-2xl overflow-hidden grid place-items-center"
      style={photo ? undefined : { background: id.bg }}
    >
      {photo ? (
        <img src={photo} loading="lazy" decoding="async" alt="" className="size-full object-cover" />
      ) : (
        <span className="poster text-[23px] sm:text-[32px]" style={{ color: id.fg }}>
          {initials(item.candidate_name)}
        </span>
      )}
    </div>
  )
}

export const MatchCard = memo(function MatchCard({
  item,
  info,
  picked,
  full,
  toggle,
  saved = false,
  inspect,
}: {
  item: MatchListItem
  info?: Preview
  picked?: boolean
  full?: boolean
  toggle?: (id: string) => void
  saved?: boolean
  inspect?: (id: string) => void
}) {
  const [expanded, expand] = useState(false)
  const [show, setShow] = useState(false)
  function details() {
    if (inspect && window.matchMedia('(min-width: 1100px)').matches) inspect(item.match_id)
    else setShow(true)
  }
  const pct = scorePercent(item.combined_score)
  const band = scoreBand(pct)
  const canChat = canChatWith(item.state)
  const path = `/matches/${item.match_id}`
  const moved = item.taste_rank_change ?? 0
  return (
    <article
      data-reveal-item=""
      className="surface relative flex flex-col min-w-0 rounded-[22px] p-4 sm:p-5 transition-shadow hover:shadow-[var(--shadow-lift)]"
    >
      <div className="flex items-center gap-3 sm:gap-4">
        <Portrait item={item} />
        <div className="flex-1 min-w-0">
          <h2 className="text-[19px] sm:text-[22px] font-bold leading-tight [overflow-wrap:anywhere]">
            {item.candidate_name}
          </h2>
          <p className="text-[13px] sm:text-sm mt-1 flex gap-x-2 flex-wrap">
            <span>{item.seeker_type === 'has_place' ? 'Has a place' : 'Looking for a place'}</span>
            {moved > 0 && <span className="font-bold text-cohab-primary">↑{moved} for you</span>}
          </p>
        </div>
        <button
          type="button"
          onClick={details}
          className="shrink-0 rounded-full hover:bg-cohab-tint"
          aria-label={'Explore compatibility with ' + item.candidate_name}
        >
          <div className="text-right sm:hidden shrink-0">
            <span className="text-[21px] font-extrabold leading-none" style={{ color: BAND_COLOR[band] }}>
              {pct}%
            </span>
            <span className="block text-xs font-medium mt-1">{band} fit</span>
          </div>
          <div className="hidden sm:block text-center">
            <ScoreRing pct={pct} size={64} stroke={6} animate={!coarsePointer.matches}>
              <span className="font-extrabold text-lg text-cohab-ink">{pct}%</span>
            </ScoreRing>
            <span className="sr-only">{band} fit</span>
          </div>
        </button>
      </div>
      {info?.photos.length ? <Gallery photos={info.photos} /> : null}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm mt-4">
        <span className="font-semibold text-cohab-ink">
          ₹{item.budget_min.toLocaleString('en-IN')}
          {item.budget_max !== item.budget_min && `–${item.budget_max.toLocaleString('en-IN')}`} / month
        </span>
        <span className="inline-flex items-center gap-1">
          <MapPin className="size-4" aria-hidden />
          {item.listing_locality || item.city}
        </span>
        <TierBadge
          tier={item.confidence_tier}
          source={item.calibration_source}
          probability={item.would_message_probability}
        />
      </div>
      <ul className="my-4 space-y-1.5 text-sm leading-snug">
        {item.agreements.slice(0, 3).map((text, i) => (
          <li key={text} className={i === 2 ? 'hidden sm:flex gap-2' : 'flex gap-2'}>
            <Check aria-hidden className="size-4 mt-0.5 text-cohab-good shrink-0" strokeWidth={2.5} />
            {text}
          </li>
        ))}
      </ul>
      {item.divergence && (
        <p className="mb-4 text-sm">
          <strong className="text-cohab-ink">Discuss together · </strong>
          {item.divergence}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between mt-auto gap-x-2">
        {toggle && <Pick name={item.candidate_name} active={!!picked} full={!!full} toggle={() => toggle(item.match_id)} />}
        <button
          aria-expanded={expanded}
          onClick={() => expand(!expanded)}
          className="py-3 text-sm text-cohab-primary font-semibold"
        >
          {expanded ? 'Less info' : saved ? 'Details & note' : 'More info'} {expanded ? '−' : '+'}
        </button>
      </div>
      {expanded && (
        <div className="cohab-expand border-t border-cohab-border py-3 text-sm">
          <Trust info={info} />
          <p>{summary(item)}</p>
          {item.course && <p>{item.course}</p>}
          {info?.deposit != null && <Costs monthly={item.budget_min} deposit={info.deposit} />}
          <button className="font-bold text-cohab-primary min-h-11" onClick={details}>
            Explore compatibility →
          </button>
          {saved && <Note id={item.match_id} />}
        </div>
      )}
      <Dialog
        open={show}
        onClose={() => setShow(false)}
        title={'Your fit with ' + item.candidate_name}
        className="cohab-desktop:max-w-lg"
      >
        <Breakdown info={info} />
      </Dialog>
      <div className="flex items-center gap-2 pt-3 border-t border-cohab-border-soft">
        <Link
          to={path}
          aria-label={`View match with ${item.candidate_name}`}
          className="inline-flex items-center gap-1 h-11 font-bold text-sm text-cohab-primary hover:underline"
        >
          View match <ArrowUpRight aria-hidden className="size-4" />
        </Link>
        <SaveToggle
          matchId={item.match_id}
          className="relative ml-auto size-11 shrink-0 bg-cohab-row-tint hover:bg-cohab-tint [&>svg]:size-5"
        />
        {canChat && (
          <Link
            to={`${path}/chat`}
            aria-label={`Chat with ${item.candidate_name}`}
            className="relative inline-flex items-center justify-center gap-2 h-11 px-4 sm:px-5 rounded-full bg-cohab-fill text-cohab-on-fill font-bold text-sm hover:opacity-85"
          >
            <MessageCircle className="size-4" aria-hidden />
            Chat
          </Link>
        )}
      </div>
    </article>
  )
})
