import { useEffect, useRef } from 'react'
import { enter, whenVisible } from '@/lib/motion'

export function Reveal({ children, className }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (el) return whenVisible(el, () => enter(el))
  }, [])
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  )
}
