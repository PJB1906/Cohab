import { useEffect, useState } from 'react'
import { Bell, MessageCircle, Users } from 'lucide-react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { api } from '@/api/client'
import { Dialog } from './ui/dialog'
import { useThreads } from '@/hooks/useThreads'

type Alert = { id: string; chat: boolean; name: string; at: string; new: boolean }
const heartbeatInterval = 10 * 60_000

export function Notifications({ userId }: { userId: string }) {
  const [open, set] = useState(false)
  const { data: threads } = useThreads()
  const alerts = useQuery({
    queryKey: ['notifications'],
    queryFn: () => api.get<Alert[]>('/member/alerts'),
    refetchInterval: 60000,
    staleTime: 30000,
  })
  const count = alerts.data?.filter((a) => a.new).length ?? 0
  const unread = threads?.filter((t) => t.unread_count > 0) ?? []
  const [failed, error] = useState(false)
  const client = useQueryClient()
  useEffect(() => {
    // Route changes remount the header. Reuse the last ping and its in-flight
    // request for this member instead of writing activity on every navigation.
    const key = ['heartbeat', userId]
    let timer: number
    let disposed = false
    let sending = false
    async function heartbeat() {
      window.clearTimeout(timer)
      if (document.hidden || disposed || sending) return
      const last = client.getQueryState(key)?.dataUpdatedAt ?? 0
      const wait = last + heartbeatInterval - Date.now()
      if (wait > 0) {
        timer = window.setTimeout(heartbeat, wait)
        return
      }
      sending = true
      try {
        const available = await client.fetchQuery({
          queryKey: key,
          queryFn: async () => (await api.patch<{ ai: boolean }>('/member/settings', { heartbeat: true })).ai,
          gcTime: heartbeatInterval * 2,
          retry: false,
        })
        // Availability is a server flag, not a member preference. Never
        // overwrite edits to the profile settings with a heartbeat response.
        if (!disposed) client.setQueryData(['assistant-available'], available)
      } catch {
        // Background activity is optional. Assistant can check on demand.
      }
      sending = false
      if (!disposed && !document.hidden) timer = window.setTimeout(heartbeat, heartbeatInterval)
    }
    void heartbeat()
    document.addEventListener('visibilitychange', heartbeat)
    return () => {
      disposed = true
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', heartbeat)
    }
  }, [client, userId])
  return (
    <>
      <button
        aria-label="Notifications"
        onClick={() => {
          set(true)
          alerts.refetch()
        }}
        className="relative size-10 grid place-items-center rounded-full hover:bg-cohab-tint shrink-0"
      >
        <Bell size={19} aria-hidden />
        {!!(count + unread.length) && (
          <span className="absolute top-2 right-2 size-2.5 rounded-full bg-cohab-primary border border-cohab-card" />
        )}
      </button>
      <Dialog open={open} title="Notifications" onClose={() => set(false)} className="cohab-desktop:max-w-lg">
        <div className="text-sm">
          {unread.map((t) => (
            <Link
              key={t.match_id}
              className="flex gap-3 bg-cohab-tint p-3 rounded-xl mb-2"
              to={'/matches/' + t.match_id + '/chat'}
            >
              <MessageCircle size={17} />
              {t.candidate_name} · {t.unread_count} unread
            </Link>
          ))}
          <div className="flex justify-between items-center gap-2">
            <b>Recent matches</b>
            {count > 0 && (
              <button
                className="font-bold text-cohab-primary h-11"
                onClick={async () => {
                  try {
                    await api.patch('/member/settings', { seen: true })
                    error(false)
                    alerts.refetch()
                  } catch {
                    error(true)
                  }
                }}
              >
                Mark seen
              </button>
            )}
          </div>
          {(failed || alerts.error) && <p role="alert">Couldn’t refresh notifications.</p>}
          {alerts.data?.map((a) => (
            <Link
              key={a.id}
              className="flex items-center gap-3 py-3 border-b border-cohab-border"
              to={'/matches/' + a.id + (a.chat ? '/chat' : '')}
            >
              <Users size={18} className="shrink-0 text-cohab-primary" />
              <span className="flex-1">
                {a.chat ? 'Mutual match' : 'Compatible student'} · <strong>{a.name}</strong>
                <small className="block">{new Date(a.at).toLocaleDateString()}</small>
              </span>
              {a.new && <span className="text-xs text-cohab-primary font-bold">New</span>}
            </Link>
          ))}
          {alerts.data?.length === 0 && <p className="my-4">We’ll show new compatible students here.</p>}
          <Link className="block text-cohab-primary mt-4 font-bold" to="/profile" onClick={() => set(false)}>
            Notification settings →
          </Link>
        </div>
      </Dialog>
    </>
  )
}
