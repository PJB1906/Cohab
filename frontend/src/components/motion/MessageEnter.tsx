import { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'

// Message keys persist between polls. Remember recent IDs across thread changes too.
const seen = new Set<string>()
export function MessageEnter({
  id,
  mine,
  firstPaint,
  className,
  children,
}: {
  id: string
  mine: boolean
  firstPaint: boolean
  className?: string
  children: React.ReactNode
}) {
  const [isNew] = useState(() => !firstPaint && !seen.has(id))
  useEffect(() => {
    seen.add(id)
    if (seen.size > 500) seen.delete(seen.values().next().value!)
  }, [id])
  return (
    <div className={cn(className, isNew && 'message-enter', mine ? 'origin-bottom-right' : 'origin-bottom-left')}>
      {children}
    </div>
  )
}
