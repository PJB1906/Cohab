import type { ImgHTMLAttributes } from 'react'

type SitePhotoProps = ImgHTMLAttributes<HTMLImageElement> & { src: string; sizes: string }

/** Build variants come from scripts/optimize-assets.mjs. Vite dev uses the originals. */
export function SitePhoto({ src, sizes, ...props }: SitePhotoProps) {
  const srcSet =
    import.meta.env.PROD && /^\/photos\/[\w-]+\.webp$/.test(src)
      ? [320, 640, 960].map((width) => src.replace('.webp', '-' + width + '.webp') + ' ' + width + 'w').join(', ')
      : undefined
  return <img decoding="async" {...props} sizes={sizes} srcSet={srcSet} src={src} />
}
