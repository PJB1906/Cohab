import { easeOut, prefersReducedMotion } from './motion'

// Listen above React portals so sheets and menus get the same feedback as pages.
// Only animate activated controls. Dragging and editing text stay motion-free.
export function installTapMotion() {
  const root = document.documentElement
  root.dataset.android = 'true'
  const active = new WeakMap<Element, Animation>()

  function onClick(event: MouseEvent) {
    if (!(event.target instanceof Element) || !event.isTrusted || event.detail === 0) return
    const control = event.target.closest(
      'button, a[href], summary, label, input[type=checkbox], input[type=radio], [role=option], [role=button], [role=tab]',
    )
    if (!control || control.matches(':disabled, [aria-disabled=true]') || prefersReducedMotion()) return
    const target = control instanceof HTMLLabelElement ? control.control : control
    if (!target?.animate || target.matches(':disabled, input[type=file]')) return
    // Keep the hit area in place. Restart only our own short release animation.
    active.get(target)?.cancel()
    const icon = target.matches('input, [aria-pressed], [role=switch]')
    const motion = target.animate(
      icon ? [{scale:'0.92'}, {scale:'1.04', offset:0.6}, {scale:'1'}]
        : [{scale:'0.975'}, {scale:'1'}],
      { duration: icon ? 190 : 145, easing: easeOut },
    )
    active.set(target, motion)
  }

  document.addEventListener('click', onClick, true)
  return () => {
    document.removeEventListener('click', onClick, true)
    delete root.dataset.android
  }
}
