export const coarsePointer = import.meta.env.SSR ? { matches: false } : window.matchMedia('(pointer: coarse)')

/** Read at the point of interaction, including after a change in OS settings. */
export function prefersReducedMotion(): boolean {
  if (import.meta.env.SSR) return true
  return (
    document.documentElement.dataset.reduce === 'yes' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

export const easeOut = 'cubic-bezier(.22, 1, .36, 1)'

/** The normal DOM is always the final state. If an animation is skipped,
 * interrupted or unsupported, content is already visible and usable. */
export function enter(el: HTMLElement, distance = 6, delay = 0) {
  if (prefersReducedMotion() || !el.animate) return
  const animation = el.animate(
    [
      { opacity: 0.65, transform: distance ? `translateY(${distance}px)` : 'none' },
      { opacity: 1, transform: 'none' },
    ],
    { duration: 220, easing: easeOut, delay, fill: 'backwards' },
  )
  return () => animation.cancel()
}

export function whenVisible(el: Element, run: () => void) {
  if (prefersReducedMotion() || !('IntersectionObserver' in window)) return
  const observer = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return
    observer.disconnect()
    if (!prefersReducedMotion()) run()
  })
  observer.observe(el)
  return () => observer.disconnect()
}
