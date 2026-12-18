import { useLayoutEffect, useRef } from 'react'
import { enter } from '@/lib/motion'

export function StepTransition({
  step,
  className,
  children,
}: {
  step: string
  className?: string
  children: React.ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (ref.current) return enter(ref.current)
  }, [step])

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  )
}
