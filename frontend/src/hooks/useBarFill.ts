import { useEffect, useRef } from 'react'
import { easeOut, whenVisible } from '@/lib/motion'

export function useBarFill<T extends HTMLElement>(pct: number) {
  const ref = useRef<T>(null)
  useEffect(() => {
    const bar = ref.current
    if (!bar) return
    return whenVisible(bar, () => {
      bar.animate?.([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], {
        duration: 200 + pct * 3,
        easing: easeOut,
      })
    })
  }, [pct])
  return ref
}
