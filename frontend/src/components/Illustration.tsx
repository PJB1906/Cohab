import { cn } from '@/lib/utils'

export type IllustrationName = 'breakfast' | 'saved' | 'chat' | 'searching' | 'moving' | 'say-hi' | 'neighbors'

/** Cobalt unDraw illustrations. Use the alternate artwork on fixed dark panels. */
export function Illustration({
  name,
  className,
  forceDark = false,
}: {
  name: IllustrationName
  className?: string
  forceDark?: boolean
}) {
  return (
    <img
      src={`/illustrations/${name}${forceDark ? '-dark' : ''}.svg`}
      alt=""
      aria-hidden
      draggable={false}
      className={cn('object-contain select-none', className)}
    />
  )
}
