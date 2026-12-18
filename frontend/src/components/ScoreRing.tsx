import { useEffect, useRef } from 'react'
import { easeOut, whenVisible } from '@/lib/motion'
import { scoreBand, BAND_COLOR } from '@/lib/score'

export function ScoreRing({
  pct,
  size = 104,
  stroke = 9,
  animate = true,
  track = 'var(--color-cohab-track)',
  children,
}: {
  pct: number
  size?: number
  stroke?: number
  /** Override the track colour to suit the surrounding surface. */
  animate?: boolean
  track?: string
  children?: React.ReactNode
}) {
  const arc = useRef<SVGCircleElement>(null)
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const dash = (Math.max(0, Math.min(100, pct)) / 100) * c
  useEffect(() => {
    const el = arc.current
    if (el && animate)
      return whenVisible(el, () => {
        el.animate?.([{ strokeDashoffset: String(c) }, { strokeDashoffset: String(c - dash) }], {
          duration: 520,
          easing: easeOut,
        })
      })
  }, [animate, c, dash])

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <circle
          ref={arc}
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={BAND_COLOR[scoreBand(pct)]}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - dash}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">{children}</div>
    </div>
  )
}
