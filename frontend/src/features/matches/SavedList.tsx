import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { savedApi } from '@/api/saved'
import { AppShell } from '@/components/AppShell'
import { RevealGroup } from '@/components/motion/RevealGroup'
import { MatchCard } from './MatchCard'
import { PageBanner } from '@/components/PageBanner'
import { EmptyState, emptyActionClass } from '@/components/EmptyState'

export function SavedList() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['saved'],
    queryFn: () => savedApi.list(),
  })


  return (
    <AppShell>
      <div className="mx-auto max-w-[1000px] px-4 sm:px-6 py-5">
        <PageBanner photo="/photos/balcony-plants.webp" title="Saved" size="sm" className="mb-5">
          <p className="text-sm text-white/90">Only you see this list. Scores reflect the original match.</p>
        </PageBanner>
        {isLoading && <p role="status">Loading saved matches…</p>}
        {error && <p role="alert">Couldn’t load saved matches. Try again shortly.</p>}
        {data?.length === 0 && (
          <EmptyState art="saved" title="Nothing saved yet" action={<Link to="/matches" className={emptyActionClass}>Browse matches</Link>}>
            Tap the bookmark on any match to keep them here.
          </EmptyState>
        )}
        <RevealGroup className="grid grid-cols-1 lg:grid-cols-2 gap-4" runKey={data?.length}>
          {data?.map(({ match }) => <MatchCard key={match.match_id} item={match} />)}
        </RevealGroup>
      </div>
    </AppShell>
  )
}
