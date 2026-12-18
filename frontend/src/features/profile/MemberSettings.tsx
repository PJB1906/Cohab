import { lazy, Suspense, useState } from 'react'
import { DeletionRequest } from './DeletionRequest'
import { android } from '@/android'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/client'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import type { ListingOut } from '@/api/types'

type Settings = { deletion_pending: boolean; activity: boolean; id_status: string | null; push: boolean; push_key?: string; ai: boolean }
const key = ['member-settings']
const DeviceSettings = android ? lazy(() => import('@/AndroidShell').then(m => ({default:m.DeviceSettings}))) : null
export function MemberSettings() {
  const client = useQueryClient()
  const { data: s, isError } = useQuery({ queryKey: key, queryFn: () => api.get<Settings>('/member/settings') })
  const [file, pick] = useState<File>()
  const [idOpen, show] = useState(false)
  const [error, setError] = useState('')
  const update = useMutation({
    mutationFn: async (action: 'activity' | 'id' | 'withdraw' | 'push') => {
      if (!s) throw Error('Settings unavailable.')
      if (action === 'activity') return api.patch<Settings>('/member/settings', { activity: !s.activity })
      if (action === 'withdraw') return api.delete<Settings>('/member/student-id')
      if (action === 'id' && file) {
        const data = new FormData()
        data.append('file', file)
        return api.postForm<Settings>('/member/student-id', data)
      }
      if (action !== 'push') throw Error('Select an image first.')
      if (s.push) {
        const result = await api.delete<Settings>('/member/push')
        if ('serviceWorker' in navigator) {
          const reg = await navigator.serviceWorker.getRegistration()
          await (await reg?.pushManager?.getSubscription())?.unsubscribe()
        }
        return result
      }
      if (!s.push_key || !('PushManager' in window) || !('serviceWorker' in navigator))
        throw Error('Push is unavailable here.')
      if ((await Notification.requestPermission()) !== 'granted')
        throw Error('Notifications are off in your browser settings.')
      const reg = await navigator.serviceWorker.getRegistration()
      if (!reg) throw Error('Service worker unavailable. Try refreshing the page.')
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: s.push_key })
      try {
        return await api.put<Settings>('/member/push', sub.toJSON())
      } catch (e) {
        await sub.unsubscribe()
        throw e
      }
    },
    onSuccess: (data) => {
      client.setQueryData(key, data)
      show(false)
      pick(undefined)
    },
  })
  function change(setting: 'reduce' | 'large', enabled: boolean) {
    try {
      localStorage.setItem('cohab-' + setting, enabled ? 'yes' : 'no')
      document.documentElement.dataset[setting] = enabled ? 'yes' : 'no'
      if (setting === 'reduce') window.location.reload()
    } catch {
      setError('This browser cannot store preferences.')
    }
  }
  return (
    <div className="space-y-3 text-sm mb-5">
      {DeviceSettings && <Suspense fallback={null}><DeviceSettings /></Suspense>}
      <label className="flex gap-3 items-center py-2">
        <input
          type="checkbox"
          className="size-5"
          defaultChecked={document.documentElement.dataset.reduce === 'yes'}
          onChange={(e) => change('reduce', e.target.checked)}
        />
        Reduce motion on this device
      </label>
      <label className="flex gap-3 items-center py-2">
        <input
          type="checkbox"
          className="size-5"
          defaultChecked={document.documentElement.dataset.large === 'yes'}
          onChange={(e) => change('large', e.target.checked)}
        />
        Larger text
      </label>
      {s && (
        <>
          <label className="flex gap-3 items-center py-2">
            <input
              type="checkbox"
              className="size-5 shrink-0"
              checked={s.activity}
              disabled={update.isPending}
              onChange={() => update.mutate('activity')}
            />
            Show matches when I’ve been active in the last day
          </label>
          {!android && (s.push || s.push_key) && <>
          <label className="flex gap-3 items-center py-2">
            <input
              type="checkbox"
              className="size-5 shrink-0"
              checked={s.push}
              disabled={(!s.push && !s.push_key) || update.isPending}
              onChange={() => update.mutate('push')}
            />
            Push notifications for new matches
          </label>
          <p className="text-xs">
            {s.push_key
              ? 'One device at a time. Signing out turns off push notifications.'
              : 'Push notifications are not configured on this server.'}
          </p>
          </>}
          <div className="rounded-xl border border-cohab-border p-4 space-y-2">
            <strong>Student ID check · Optional</strong>
            <p>
              {s.id_status === 'approved'
                ? 'ID checked'
                : s.id_status === 'pending'
                  ? 'Awaiting moderator review'
                  : s.id_status === 'declined'
                    ? 'Unable to verify. Try another image.'
                    : 'Add an ID badge to your profile.'}
            </p>
            {s.id_status === 'pending' || s.id_status === 'approved' ? (
              <Button
                size="sm"
                variant="secondary"
                disabled={update.isPending}
                onClick={() => update.mutate('withdraw')}
              >
                {s.id_status === 'approved' ? 'Remove ID badge' : 'Withdraw and delete image'}
              </Button>
            ) : (
              <Button size="sm" variant="secondary" onClick={() => show(true)}>
                Verify student ID
              </Button>
            )}
          </div>
          <DeletionRequest pending={s.deletion_pending} />
        </>
      )}
      {(error || isError || update.error) && (
        <p role="alert" className="text-cohab-accent">
          {error || update.error?.message || 'Couldn’t load your settings.'}
        </p>
      )}
      <Dialog
        title="Verify your student ID"
        open={idOpen}
        onClose={() => {
          show(false)
          pick(undefined)
        }}
      >
        <p className="text-sm">
          For an optional badge, submit only your student ID, never government documents. Show only your name, institution and validity dates. Cover the number, barcode, address and other
          details. Only a moderator can review this image. We encrypt it and remove it on decision or withdrawal. Review lasts up to seven days.
        </p>
        <input
          aria-label="Redacted student ID"
          className="w-full my-5 text-sm"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => pick(e.target.files?.[0])}
        />
        {update.error && <p role="alert">{update.error.message}</p>}
        <Button disabled={!file} loading={update.isPending} onClick={() => update.mutate('id')}>
          Submit for review
        </Button>
      </Dialog>
    </div>
  )
}

export function Availability({ listing }: { listing: ListingOut }) {
  const client = useQueryClient()
  const action = useMutation({
    mutationFn: (path: string) => api.post('/member/' + path),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['listing'] })
      client.invalidateQueries({ queryKey: ['matches'] })
    },
  })
  const until = new Date(new Date(listing.confirmed_at).getTime() + 30 * 86400000)
  return (
    <div className="mt-4 p-4 bg-cohab-tint rounded-2xl text-sm space-y-2">
      <strong>
        {listing.available
          ? 'Active until ' + until.toLocaleDateString('en-IN')
          : 'Expired · hidden from new matches'}
      </strong>
      <p>
        Confirm every 30 days to keep your room visible.{' '}
        {listing.review_status && 'Listing review · ' + listing.review_status}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={action.isPending} onClick={() => action.mutate('confirm-room')}>
          Still available
        </Button>
        {listing.available && !['pending', 'approved'].includes(listing.review_status ?? '') && (
          <Button
            size="sm"
            variant="secondary"
            disabled={action.isPending}
            onClick={() => action.mutate('review-room')}
          >
            Request review
          </Button>
        )}
      </div>
      {action.error && <p role="alert">{action.error.message}</p>}
      {action.isSuccess && (
        <p role="status">{action.variables === 'confirm-room' ? 'Availability confirmed' : 'Review requested'}</p>
      )}
    </div>
  )
}

type Request = {
  revision: string
  uid: string
  kind: 'id' | 'room'
  name: string
  institution?: string
  area?: string
  rent?: number
  duplicates?: number
  description?: string
  photos?: string[]
}
export function ReviewQueue() {
  const pending = useQuery({
    queryKey: ['verification'],
    queryFn: () => api.get<Request[]>('/member/reviews'),
    gcTime: 0,
  })
  const review = useMutation({
    mutationFn: ({ uid, kind, decision, revision }: Pick<Request, 'uid' | 'kind' | 'revision'> & { decision: string }) =>
      api.put('/member/reviews/' + uid, { kind, decision, revision }),
    onSuccess: () => pending.refetch(),
  })
  return (
    <details className="mx-auto max-w-4xl surface rounded-2xl p-5 my-4">
      <summary className="font-bold cursor-pointer">
        Student ID and listing reviews · {pending.data?.length ?? 0}
      </summary>
      {(pending.error || review.error) && <p role="alert">Unable to process reviews. Refresh the queue.</p>}
      {pending.data?.map((r) => (
        <section key={r.uid + r.kind + r.revision} className="py-4 space-y-3 border-t border-cohab-border">
          <strong>
            {r.name} · {r.institution || r.area}
          </strong>
          {r.kind === 'id' ? (
            <img
              loading="lazy"
              className="max-h-80"
              alt="Student ID for review"
              src={'/api/member/reviews/' + r.uid + '/image?revision=' + encodeURIComponent(r.revision)}
            />
          ) : (
            <>
              <p>
                ₹{r.rent} · {r.description}
              </p>
              <p>
                {r.duplicates} possible duplicate listings based on shared photos or identical listing details.
              </p>
              <div className="flex overflow-x-auto gap-2">
                {r.photos?.map((src, i) => (
                  <img key={i} src={src} className="h-36" alt="Listing photo" />
                ))}
              </div>
            </>
          )}
          <div className="flex gap-2">
            {['approved', 'declined'].map((d) => (
              <Button
                key={d}
                variant={d === 'approved' ? 'primary' : 'secondary'}
                disabled={review.isPending}
                onClick={() => review.mutate({ uid: r.uid, kind: r.kind, decision: d, revision: r.revision })}
              >
                {d === 'approved' ? 'Approve' : 'Decline'}
              </Button>
            ))}
          </div>
        </section>
      ))}
    </details>
  )
}
