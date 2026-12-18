import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

export function WeightTile({ title, sub, selected, disabled, onClick }: {
  title: string
  sub: string
  selected: boolean
  disabled: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'flex items-center gap-3 text-left rounded-2xl p-4 border transition-colors cursor-pointer disabled:cursor-default',
        selected ? 'bg-cohab-tint border-cohab-primary' : 'bg-cohab-card border-cohab-border enabled:hover:border-cohab-primary',
      )}
    >
      <span className={cn('shrink-0 grid place-items-center rounded-lg size-6',
        selected ? 'bg-cohab-fill text-cohab-on-fill' : 'border border-cohab-border bg-cohab-bg')}>
        {selected && <Check className="size-4" aria-hidden />}
      </span>
      <span>
        <span className="block text-base font-bold text-cohab-ink">{title}</span>
        <span className="block text-[13px] text-cohab-muted leading-snug mt-0.5">{sub}</span>
      </span>
    </button>
  )
}
