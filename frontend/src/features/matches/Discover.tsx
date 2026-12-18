import { useState } from 'react'
import { Link } from 'react-router-dom'
import { MapPin, Sun, X } from 'lucide-react'
import { Dialog } from '@/components/ui/dialog'
import type { MatchListItem } from '@/api/types'
import { scorePercent } from '@/lib/score'
import { Assistant, type SearchResult } from '@/components/Assistant'
import { summary } from './previews'

// Schematic positions for the pilot neighbourhoods only, never an address.
const areas: Record<string, [number, number]> = {
  Hebbal: [34, 10],
  'Kalyan Nagar': [60, 18],
  Indiranagar: [58, 37],
  Whitefield: [92, 41],
  Marathahalli: [75, 50],
  Koramangala: [46, 56],
  Jayanagar: [23, 58],
  'JP Nagar': [19, 70],
  'BTM Layout': [36, 68],
  'HSR Layout': [54, 67],
  'Bannerghatta Road': [30, 83],
  'Electronic City': [64, 89],
}

function filterLabel(key: string, value: string | number) {
  if (key === 'max_rent') return 'Up to ₹' + Number(value).toLocaleString('en-IN')
  if (key === 'max_km') return 'Within ' + value + ' km of campus'
  const labels: Record<string, string> = { veg: 'Vegetarian', nonveg: 'Non-vegetarian', night_owl: 'Night owl' }
  return labels[String(value)] ?? String(value).replace(/_/g, ' ')
}

export function Discover({
  items,
  search,
  apply,
}: {
  items: MatchListItem[]
  search?: SearchResult
  apply: (result?: SearchResult) => void
}) {
  const [view, setView] = useState<'today' | 'map'>()
  const [area, setArea] = useState('')
  const rooms = items.filter((m) => !!m.listing_locality)
  const names = [...new Set(rooms.map((m) => m.listing_locality!))]
  const selected = names.includes(area) ? area : names[0]
  const pool = items.slice(0, 6)
  const start = Math.floor(Date.now() / 86400000) % Math.max(1, pool.length)
  const picks = [...pool.slice(start), ...pool.slice(0, start)].slice(0, 3)
  return (
    <>
      <div className="flex flex-wrap gap-1.5 mt-3 text-sm font-bold items-center">
        <button className="browse-action" onClick={() => setView('today')}>
          <Sun size={16} aria-hidden />
          Today’s picks
        </button>
        {rooms.length > 0 && (
          <button className="browse-action" onClick={() => setView('map')}>
            <MapPin size={16} aria-hidden />
            Map
          </button>
        )}
        <Assistant task="search" ids={items.map((m) => m.match_id)} onSearch={apply} />
      </div>
      {search && (
        <button
          className="my-2 text-left inline-flex flex-wrap items-center gap-2 text-sm font-semibold text-cohab-primary"
          onClick={() => apply()}
        >
          {Object.entries(search.filters)
            .map(([k, v]) => filterLabel(k, v))
            .join(' / ')}{' '}
          <X size={16} /> Clear AI search
        </button>
      )}
      <Dialog
        open={!!view}
        title={view === 'map' ? 'Neighbourhoods' : 'Today’s picks'}
        onClose={() => setView(undefined)}
        className="cohab-desktop:max-w-2xl"
      >
        {view === 'map' ? (
          <>
            <p className="text-sm mb-3">
              Bengaluru pilot · Select a pin to browse by neighbourhood. Exact addresses stay private.
            </p>
            <div className="relative aspect-[5/4] rounded-2xl overflow-hidden area-map border border-cohab-border">
              <span className="absolute left-3 top-3 text-xs font-bold">↑ N</span>
              <span className="absolute left-1/3 top-[36%] text-xs text-cohab-muted">Central</span>
              {names.map((name, i) => {
                const pos = areas[name]
                if (!pos || !rooms.some((m) => m.listing_locality === name && /bangalore|bengaluru/i.test(m.city)))
                  return null
                return (
                  <button
                    key={name}
                    aria-label={name}
                    aria-pressed={name === selected}
                    onClick={() => setArea(name)}
                    style={{ left: pos[0] + '%', top: pos[1] + '%' }}
                    className="absolute -translate-1/2 rounded-full bg-cohab-card shadow-md border border-cohab-border size-8 sm:size-10 font-bold text-sm aria-pressed:bg-cohab-primary aria-pressed:text-white"
                  >
                    {i + 1}
                  </button>
                )
              })}
            </div>
            <label className="text-xs text-cohab-muted block mt-2">
              Schematic, not to scale. Unmapped areas appear in the list.
            </label>
            <select
              aria-label="Choose neighbourhood"
              className="my-3 bg-cohab-bg rounded-xl w-full h-11 px-3"
              value={selected}
              onChange={(e) => setArea(e.target.value)}
            >
              {names.map((name, i) => (
                <option key={name} value={name}>
                  {i + 1}. {name}
                </option>
              ))}
            </select>
            {selected && (
              <a
                className="inline-flex items-center gap-2 text-cohab-primary font-semibold text-sm min-h-11"
                target="_blank"
                rel="noreferrer"
                href={
                  'https://www.openstreetmap.org/search?query=' +
                  encodeURIComponent(selected + ', ' + rooms.find((m) => m.listing_locality === selected)?.city)
                }
              >
                <MapPin size={16} />
                Open {selected} on OpenStreetMap ↗
              </a>
            )}
          </>
        ) : (
          <p className="text-sm mb-4">
            A daily rotation from your strongest current matches. Here’s why each one stands out.
          </p>
        )}
        {(view === 'map' ? rooms.filter((m) => m.listing_locality === selected) : picks).map((m) => (
          <Link
            key={m.match_id}
            to={'/matches/' + m.match_id}
            className="block rounded-xl border border-cohab-border hover:border-cohab-primary p-4 mb-2"
          >
            <div className="flex justify-between font-bold gap-2">
              <span>{m.candidate_name}</span>
              <span className="text-cohab-primary">{scorePercent(m.combined_score)}%</span>
            </div>
            <p className="text-sm mt-1">{summary(m)}</p>
            <p className="text-sm mt-2">{m.agreements[0] || 'Your budgets and move-in dates are compatible.'}</p>
          </Link>
        ))}
      </Dialog>
    </>
  )
}
