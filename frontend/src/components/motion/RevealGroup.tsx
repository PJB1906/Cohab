import { useEffect, useRef } from 'react'
import { coarsePointer, enter, prefersReducedMotion } from '@/lib/motion'

/** Observe a list as a group. Retained cards stay visible when filters change.
 * Only a newly visible card gets an entrance, and a fast scroll never has
 * to wait for JS to unhide a row. */
export function RevealGroup({
  children,
  className,
  runKey,
}: {
  children: React.ReactNode
  className?: string
  runKey?: string | number
}) {
  const ref = useRef<HTMLDivElement>(null)
  const seen = useRef(new WeakSet<Element>())

  useEffect(() => {
    if (!ref.current || prefersReducedMotion() || !('IntersectionObserver' in window)) return
    // On touch devices CSS animates the leading cards once. Scrolling
    // through the rest of the list needs no observer or animation setup.
    if (coarsePointer.matches) return
    const observer = new IntersectionObserver((entries) => {
      let index = 0
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        const card = entry.target as HTMLElement
        observer.unobserve(card)
        seen.current.add(card)
        enter(card, 7, Math.min(index++, 3) * 30)
      }
    })
    for (const card of ref.current.querySelectorAll('[data-reveal-item]')) {
      if (!seen.current.has(card)) observer.observe(card)
    }
    return () => observer.disconnect()
  }, [runKey])

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  )
}
