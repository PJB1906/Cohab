import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import type { ChemistryRow } from '@/components/Chemistry'
import { scorePercent } from '@/lib/score'

function Fit({ score }: { score: number }) {
  const pct = scorePercent(score)
  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4">
      <span className="tabular-nums font-semibold sm:w-12">{pct}%</span>
      <span aria-hidden className="h-1 rounded-full bg-cohab-track w-full max-w-28 overflow-hidden">
        <span
          className={
            'block rounded-full h-full ' +
            (score < 0.5 ? 'bg-cohab-accent' : score >= 0.8 ? 'bg-cohab-primary' : 'bg-cohab-subtle')
          }
          style={{ width: pct + '%' }}
        />
      </span>
    </div>
  )
}

export function HabitComparison({ rows, name }: { rows: ChemistryRow[]; name: string }) {
  const [expanded, setExpanded] = useState(false)
  const visible = expanded ? rows : rows.slice(0, 5)
  if (!rows.length) return null
  return (
    <div className="mt-6">
      <h3 className="font-bold text-lg">Habits at a glance</h3>
      <p className="mt-1 mb-3 text-sm text-cohab-muted">
        See how well {name} fits your preferences and how well you fit theirs. The lowest scores come first.
      </p>
      <table className="w-full table-fixed text-sm text-left [overflow-wrap:anywhere]">
        <thead className="text-xs text-cohab-muted">
          <tr>
            <th scope="col" className="font-medium w-[43%] py-3">
              Habit
            </th>
            <th scope="col" className="font-medium pr-3">
              For you
            </th>
            <th scope="col" className="font-medium">
              For {name}
            </th>
          </tr>
        </thead>
        <tbody>
          {visible.map((row) => (
            <tr key={row.key} className="habit-row border-t border-cohab-border-soft">
              <th scope="row" className="font-medium py-3.5 pr-3">
                {row.label}
              </th>
              <td className="pr-3">
                <Fit score={row.you} />
              </td>
              <td>
                <Fit score={row.them} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > 5 && (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
          className="w-full flex gap-2 items-center justify-center border-t border-cohab-border mt-1 pt-3 min-h-12 text-sm text-cohab-primary font-semibold"
        >
          {expanded ? 'Show fewer habits' : 'See all ' + rows.length + ' habits'}
          <ChevronDown size={16} className={expanded ? 'rotate-180' : ''} aria-hidden />
        </button>
      )}
    </div>
  )
}
