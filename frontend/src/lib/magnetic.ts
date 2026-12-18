import { prefersReducedMotion } from './motion'

/** Follow desktop pointers without measuring every pointer event or moving
 * touch targets. A frame can update at most one button. */
export function installMagnetic(): void {
  if (prefersReducedMotion() || !matchMedia('(hover: hover) and (pointer: fine)').matches) return

  let frame = 0
  let active: HTMLElement | null = null
  function reset() {
    cancelAnimationFrame(frame)
    frame = 0
    active?.style.removeProperty('transform')
    active = null
  }
  document.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType !== 'mouse' || !(event.target instanceof Element)) return
      const el = event.target.closest<HTMLElement>('.btn-ink:not(:disabled), .btn-raised:not(:disabled)')
      if (el !== active) reset()
      if (!el || frame) return
      active = el
      frame = requestAnimationFrame(() => {
        frame = 0
        if (!el.isConnected || prefersReducedMotion()) return reset()
        const rect = el.getBoundingClientRect()
        const x = Math.max(-5, Math.min(5, (event.clientX - rect.left - rect.width / 2) * 0.1))
        const y = Math.max(-3, Math.min(3, (event.clientY - rect.top - rect.height / 2) * 0.2))
        el.style.transform = `translate(${x}px, ${y}px)`
      })
    },
    { passive: true },
  )
  document.addEventListener('pointerout', (event) => {
    if (active && !(event.relatedTarget instanceof Node && active.contains(event.relatedTarget))) reset()
  })
}
