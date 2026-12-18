import { SitePhoto } from '@/components/SitePhoto'
import { cn } from '@/lib/utils'

/** The head of a page (D-14.26): a photograph in its own colour, slowly
 * pushing in, under a neutral shade that only darkens where the words sit.
 * Title and copy rise in one after another. The photo is scenery, never a
 * claim about a member or a room. */
export function PageBanner({
  photo,
  label,
  title,
  size = 'md',
  className,
  aside,
  children,
}: {
  photo: string
  label?: string
  title: string
  size?: 'sm' | 'md' | 'lg'
  className?: string
  aside?: React.ReactNode
  children?: React.ReactNode
}) {
  return (
    <section
      className={cn(
        'relative isolate grain overflow-hidden rounded-[22px] text-white bg-[#0d0f14] shadow-[var(--shadow-soft)]',
        size === 'sm' && 'min-h-[122px]',
        size === 'md' && 'min-h-[170px] cohab-desktop:min-h-[230px]',
        size === 'lg' && 'min-h-[220px] cohab-desktop:min-h-[300px]',
        className,
      )}
    >
      <SitePhoto sizes="100vw" src={photo} alt="" aria-hidden className="kenburns absolute inset-0 -z-20 w-full h-full object-cover" />
      <div className="absolute inset-0 -z-10 bg-[linear-gradient(100deg,rgb(10_11_15/0.88)_0%,rgb(10_11_15/0.66)_38%,rgb(10_11_15/0.46)_72%,rgb(10_11_15/0)_100%),linear-gradient(0deg,rgb(10_11_15/0.45)_0%,rgb(10_11_15/0)_55%)]" />
      <div
        className="relative h-full p-5 cohab-desktop:p-6 flex flex-col cohab-desktop:flex-row cohab-desktop:items-end gap-5 justify-between"
      >
        <div className="min-w-0 flex flex-col gap-2.5">
          {label && (
            <span data-banner-item="" className="label text-[10px] self-start bg-cohab-sun text-cohab-on-sun rounded-full px-2.5 py-1">
              {label}
            </span>
          )}
          <h1 data-banner-item="" className="poster text-white text-[38px] cohab-desktop:text-[54px] [overflow-wrap:anywhere]">
            {title}
          </h1>
          {children && (
            <div data-banner-item="" className="flex flex-col gap-2.5">
              {children}
            </div>
          )}
        </div>
        {aside && (
          <div data-banner-item="" className="shrink-0">
            {aside}
          </div>
        )}
      </div>
    </section>
  )
}
