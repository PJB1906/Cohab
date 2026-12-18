import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, LockKeyhole, Search } from 'lucide-react'
import { useThreads } from '@/hooks/useThreads'
import { Avatar } from '@/components/ui/avatar'
import type { ChatThreadSummary } from '@/api/types'
import { cn } from '@/lib/utils'

function lastActivity(iso: string) {
  const date = new Date(iso)
  return date.toDateString() === new Date().toDateString()
    ? date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : date.toLocaleDateString([], { day: 'numeric', month: 'short' })
}

function ThreadRow({ item, active }: { item: ChatThreadSummary; active: boolean }) {
  const count = item.unread_count
  return (
    <Link
      to={`/matches/${item.match_id}/chat`}
      aria-current={active ? 'page' : undefined}
      className={cn('thread-row flex items-center gap-3 rounded-2xl px-3 py-3.5 transition-colors',
        active ? 'bg-cohab-tint' : 'hover:bg-cohab-row-tint')}
    >
      <Avatar name={item.candidate_name} src={item.avatar_url} size={46} />
      <div className="flex-1 min-w-0">
        <h3 className="text-[16px] font-bold truncate">{item.candidate_name}</h3>
        <p className={cn('mt-0.5 text-[13px]', count || !item.last_message_at ? 'font-semibold text-cohab-primary' : 'text-cohab-muted')}>
          {count ? `${count} unread ${count === 1 ? 'message' : 'messages'}` :
            item.last_message_at ? <>Last message · <time dateTime={item.last_message_at}>{lastActivity(item.last_message_at)}</time></> :
              'Mutual match · Say hello'}
        </p>
      </div>
      {count > 0 ? <span aria-hidden className="size-2.5 rounded-full bg-cohab-primary mr-1" /> :
        <ChevronRight aria-hidden className="size-4 text-cohab-subtle" />}
    </Link>
  )
}

function ThreadRail({ activeMatchId }: { activeMatchId?: string }) {
  const { data, isLoading, error, refetch } = useThreads()
  const [search, setSearch] = useState('')
  const threads = data?.filter(t => t.candidate_name.toLowerCase().includes(search.trim().toLowerCase())) ?? []

  return (
    <section aria-label="Conversations" className={cn(
      'flex-col min-h-0 min-w-0 cohab-desktop:border-r border-cohab-border',
      activeMatchId ? 'hidden cohab-desktop:flex' : 'flex',
    )}>
      <div className="p-5 border-b border-cohab-border-soft">
        <h1 className="font-extrabold text-[29px] tracking-tight">Chats</h1>
        <p className="text-sm mt-1">You can message anyone who matches back.</p>
        {Boolean(data?.length) && (
          <label className="mt-4 flex items-center gap-2 px-3 h-11 rounded-xl bg-cohab-bg focus-within:ring-2 focus-within:ring-cohab-primary">
            <Search aria-hidden className="size-4 shrink-0" />
            <input type="search" aria-label="Search chats" placeholder="Search by name" className="outline-none min-w-0 flex-1 text-base text-cohab-ink placeholder:text-cohab-subtle" value={search} onChange={e => setSearch(e.target.value)} />
          </label>
        )}
      </div>
      <div className="cohab-desktop:overflow-y-auto flex-1 p-2">
        {isLoading && <p role="status" className="p-4 text-sm">Loading chats…</p>}
        {error && <p role="alert" className="p-4 text-sm">Couldn’t refresh chats. <button className="font-bold text-cohab-primary" onClick={() => refetch()}>Try again</button></p>}
        {!error && data?.length === 0 && (
          <div className="py-10 px-4 text-center">
            <h2 className="text-lg font-bold">No chats yet</h2>
            <p className="my-3 text-sm">Show interest in someone. When they say yes too, you’ll see them here.</p>
            <Link className="inline-flex rounded-full bg-cohab-fill text-cohab-on-fill font-bold text-sm px-5 py-3" to="/matches">Browse matches</Link>
          </div>
        )}
        {Boolean(data?.length) && !threads.length && <p role="status" className="p-4 text-sm">No names match your search.</p>}
        {threads.map(item => <ThreadRow key={item.match_id} item={item} active={item.match_id === activeMatchId} />)}
      </div>
      <p className="flex gap-2 p-5 border-t border-cohab-border-soft text-xs leading-relaxed text-cohab-muted">
        <LockKeyhole aria-hidden className="size-4 shrink-0" />
        Messages are encrypted in storage. Moderators can review reported chats. There’s no end-to-end encryption.
      </p>
    </section>
  )
}

export function Inbox({ matchId, children }: { matchId?: string; children: React.ReactNode }) {
  return (
    <div className={cn('mx-auto max-w-2xl cohab-desktop:max-w-[1440px] cohab-desktop:p-6',
      !matchId && 'p-3 sm:p-6')}>
      <div className={cn('bg-cohab-card cohab-desktop:grid cohab-desktop:grid-cols-[360px_minmax(0,1fr)] cohab-desktop:grid-rows-[minmax(0,1fr)] cohab-desktop:h-[calc(100dvh-109px)] cohab-desktop:rounded-3xl cohab-desktop:border border-cohab-border overflow-hidden',
        matchId ? 'h-dvh' : 'rounded-3xl border')}>
        <ThreadRail activeMatchId={matchId} />
        {children}
      </div>
    </div>
  )
}
