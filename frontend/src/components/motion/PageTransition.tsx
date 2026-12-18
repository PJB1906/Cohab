import { useLayoutEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { enter } from '@/lib/motion'

export function PageTransition({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const { pathname } = useLocation()

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
    // Transforming a fixed action bar's ancestor would move it off screen.
    if (ref.current) return enter(ref.current, 0)
  }, [pathname])

  return <div ref={ref}>{children}</div>
}
