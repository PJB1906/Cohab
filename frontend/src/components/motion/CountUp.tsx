import { useLayoutEffect, useRef } from 'react'
import { prefersReducedMotion, whenVisible } from '@/lib/motion'

function format(n: number, decimals: number, locale?: string): string {
  if (locale) return Math.round(n).toLocaleString(locale)
  return n.toFixed(decimals)
}

/** A number that counts up to its value when scrolled into view.
 *
 * Used only where the number is the point of the block — a compatibility
 * score, a moderator KPI — never for incidental figures like a rent range,
 * which should just be readable the instant it renders.
 *
 * The element is seeded with the *final* string, so a copy-paste, a
 * screenshot before the tween starts, and assistive tech all get the real
 * value rather than a zero.
 */
export function CountUp({
  value,
  decimals = 0,
  /** Pass e.g. 'en-IN' for grouped integers; overrides `decimals`. */
  locale,
  prefix = '',
  suffix = '',
  className,
  duration = 0.55,
}: {
  value: number
  decimals?: number
  locale?: string
  prefix?: string
  suffix?: string
  className?: string
  duration?: number
}) {
  const ref = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el || prefersReducedMotion()) return

    let frame = 0
    const stop = whenVisible(el, () => {
      const start = performance.now()
      function update(now: number) {
        const t =
          prefersReducedMotion() || duration <= 0 ? 1 : Math.min(1, Math.max(0, now - start) / (1000 * duration))
        el!.textContent = prefix + format(value * (1 - (1 - t) ** 3), decimals, locale) + suffix
        if (t < 1) frame = requestAnimationFrame(update)
      }
      frame = requestAnimationFrame(update)
    })
    return () => {
      stop?.()
      cancelAnimationFrame(frame)
    }
  }, [value, decimals, locale, prefix, suffix, duration])

  return (
    <span ref={ref} className={className}>
      {prefix + format(value, decimals, locale) + suffix}
    </span>
  )
}
