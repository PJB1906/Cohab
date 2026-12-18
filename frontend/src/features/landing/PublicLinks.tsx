import { pages } from './publicInfo'

export function PublicLinks() {
  return <nav aria-label="Policies and help" className="public-links">
    {pages.map(([slug, title]) => <a key={slug} href={'/' + slug}>{title}</a>)}
  </nav>
}
