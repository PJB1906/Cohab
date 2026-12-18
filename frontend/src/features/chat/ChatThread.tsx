import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { chatApi, PiiInterruptError } from '@/api/chat'
import { useThreads } from '@/hooks/useThreads'
import { ApiError } from '@/api/client'
import { useSession } from '@/hooks/useSession'
import { AppShell } from '@/components/AppShell'
import { Avatar } from '@/components/ui/avatar'
import { Button, buttonVariants } from '@/components/ui/button'
import { ArrowLeft, Phone, SendHorizontal } from 'lucide-react'
import { Illustration } from '@/components/Illustration'
import { SafetyActions } from '@/features/safety/SafetyActions'
import { Dialog } from '@/components/ui/dialog'
import { Inbox } from '@/features/chat/ThreadList'
import { MessageEnter } from '@/components/motion/MessageEnter'
import { cn } from '@/lib/utils'

function messageTime(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

export function ChatThread() {
  const { matchId } = useParams<{ matchId: string }>()
  return (
    <AppShell hideBottomNav>
      <Inbox matchId={matchId}>
        {/* A draft or contact warning must never follow you into another chat. */}
        <Conversation key={matchId} matchId={matchId!} />
      </Inbox>
    </AppShell>
  )
}

function Conversation({ matchId }: { matchId: string }) {
  const log = useRef<HTMLDivElement>(null)
  const atBottom = useRef(true)
  const [showLatest, setShowLatest] = useState(false)
  const { data: me } = useSession()
  const queryClient = useQueryClient()

  // True only while the thread's existing history is first painted, so the
  // backlog appears in place and only messages arriving afterwards animate.
  const firstPaintRef = useRef(true)

  const [draft, setDraft] = useState('')
  const [warning, setWarning] = useState<{ message: string; body: string } | null>(null)
  const [sendError, setSendError] = useState<string | null>(null)

  const { data: threads, isError: inboxFailed, isLoading: loadingInbox } = useThreads()
  const match = threads?.find(t => t.match_id === matchId)

  const { data: messages, isLoading, isError: messagesFailed } = useQuery({
    queryKey: ['chat', matchId, 'messages'],
    queryFn: () => chatApi.list(matchId),
    enabled: Boolean(match),
    // Stop polling once a request has failed (a bad link would otherwise hit
    // the API every three seconds forever).
    refetchInterval: (q) => (q.state.status === 'error' ? false : 3000),
  })

  const sendMutation = useMutation({
    mutationFn: (opts: { body: string; confirm?: boolean }) =>
      chatApi.send(matchId, opts.body, opts.confirm),
    onSuccess: () => {
      atBottom.current = true
      setDraft('')
      queryClient.invalidateQueries({ queryKey: ['threads'] })
      setWarning(null)
      setSendError(null)
      queryClient.invalidateQueries({ queryKey: ['chat', matchId, 'messages'] })
    },
    onError: (err, opts) => {
      if (err instanceof PiiInterruptError) {
        setWarning({ message: err.warning.message, body: opts.body })
      } else {
        setWarning(null)
        setSendError(err instanceof ApiError ? err.message : 'Message could not be sent')
      }
    },
  })

  const latest = messages?.at(-1)
  const unread = messages?.some(m => m.sender_id === match?.candidate_id && !m.is_read)
  const upTo = unread ? latest?.created_at : undefined

  useEffect(() => {
    if (!upTo || showLatest || messagesFailed) return
    const recordRead = () => {
      if (document.visibilityState !== 'visible' || !atBottom.current) return
      chatApi.markRead(matchId, upTo).then(() => {
        queryClient.invalidateQueries({ queryKey: ['chat', matchId, 'messages'] })
        queryClient.invalidateQueries({ queryKey: ['threads'] })
      }).catch(() => {})
    }
    recordRead()
    document.addEventListener('visibilitychange', recordRead)
    return () => document.removeEventListener('visibilitychange', recordRead)
  }, [matchId, upTo, showLatest, messagesFailed, queryClient])

  function jumpToLatest() {
    if (log.current) log.current.scrollTop = log.current.scrollHeight
    atBottom.current = true
    setShowLatest(false)
  }

  useLayoutEffect(() => {
    if (!log.current) return
    if (atBottom.current) jumpToLatest()
    else setShowLatest(true)
    firstPaintRef.current = false
  }, [latest?.id, match?.candidate_id])

  useEffect(() => {
    if (!log.current) return
    const observer = new ResizeObserver(() => {
      if (atBottom.current) jumpToLatest()
    })
    observer.observe(log.current)
    return () => observer.disconnect()
  }, [isLoading, match?.candidate_id])

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!draft.trim() || sendMutation.isPending || warning) return
    sendMutation.mutate({ body: draft.trim() })
  }

  if (messagesFailed || (!match && (inboxFailed || !loadingInbox))) {
    return (
      <div className="p-8 text-center">
        <h2 className="font-semibold mb-3">This conversation isn’t available</h2>
        <Link to="/chats" className="text-cohab-primary font-bold">Back to your chats</Link>
      </div>
    )
  }
  if (isLoading || !match) return <p role="status" className="p-6">Loading conversation…</p>

  const firstName = match.candidate_name.split(' ')[0]
  const contactUrl = `/matches/${matchId}/contact-share`
  const shared = ['contact_shared', 'cohabiting'].includes(match.state)
  return (
    <section className="h-full flex flex-col min-h-0 min-w-0">
      <div className="flex items-center gap-1.5 sm:gap-3 px-2 sm:px-5 py-3 border-b border-cohab-border-soft">
        <Link to="/chats" aria-label="Back to chats" className="size-11 grid place-items-center cohab-desktop:hidden shrink-0">
          <ArrowLeft className="size-5" aria-hidden />
        </Link>
        <Link to={`/matches/${matchId}`} className="flex gap-2.5 items-center flex-1 min-w-0 group" aria-label={`View match with ${match.candidate_name}`}>
          <Avatar name={match.candidate_name} src={match.avatar_url} size={40} />
          <div className="min-w-0">
            <h2 className="font-bold truncate group-hover:underline">{match.candidate_name}</h2>
            <p className="text-[13px] text-cohab-primary font-medium truncate">View match →</p>
          </div>
        </Link>
        <Link to={contactUrl} aria-label={shared ? 'View contact' : 'Share contact'} className="shrink-0 flex items-center justify-center gap-2 h-11 min-w-11 sm:px-4 text-cohab-ink bg-cohab-row-tint border border-cohab-border rounded-full text-sm font-semibold">
          <Phone className="size-4" aria-hidden />
          <span className="hidden sm:inline">{shared ? 'View contact' : 'Share contact'}</span>
        </Link>
        <SafetyActions compact userId={match.candidate_id} userName={match.candidate_name} />
      </div>
      <div ref={log} role="log" aria-label="Messages" onScroll={e => {
        const el = e.currentTarget
        atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48
        if (atBottom.current) setShowLatest(false)
      }} className="flex-1 min-h-0 overflow-y-auto overscroll-contain bg-cohab-thread-bg p-4 sm:p-6">
        <p className="text-center text-xs mb-5 max-w-md mx-auto text-cohab-muted">
          Moderators can review reported chats. {shared ? 'You’ve both agreed to share contact details.' : 'Use Share contact to exchange numbers by mutual consent.'}
        </p>
        <div className="flex flex-col gap-3">
          {messages?.length === 0 && (
            <div className="flex flex-col items-center gap-3 py-6 text-center">
              <Illustration name="say-hi" className="w-[180px] h-[124px]" />
              <p className="font-bold text-lg text-cohab-ink break-words max-w-full">Say hello to {firstName}</p>
              <p className="text-sm">Try a question to get started.</p>
              {['When are you planning to move in?', 'What’s a typical weekday like for you?'].map(prompt => (
                <button key={prompt} disabled={sendMutation.isPending} onClick={() => setDraft(prompt)} className="bg-cohab-card rounded-2xl border border-cohab-border px-4 py-3 text-sm font-semibold hover:border-cohab-primary">{prompt}</button>
              ))}
            </div>
          )}
          {messages?.map((m) => {
            const mine = m.sender_id === me?.id
            return (
              <MessageEnter
                key={m.id}
                id={m.id}
                mine={mine}
                firstPaint={firstPaintRef.current}
                className={cn('flex flex-col max-w-[80%] cohab-desktop:max-w-[62%]', mine ? 'self-end items-end' : 'self-start items-start')}
              >
                <div
                  className={cn(
                    // Sticker bubbles (D-14.23): yours cobalt, theirs white with a soft
                    // shadow.
                    'whitespace-pre-wrap [overflow-wrap:anywhere] text-[15px] font-medium leading-[1.4] px-4 py-2.5',
                    mine
                      ? 'bg-cohab-bubble-mint text-white shadow-[0_8px_18px_-10px_rgb(42_75_255/0.8)] rounded-[20px] rounded-br-[5px]'
                      : 'bg-cohab-card text-cohab-ink border border-cohab-border-soft shadow-[var(--shadow-soft)] rounded-[20px] rounded-bl-[5px]',
                  )}
                >
                  {m.body}
                </div>
                <span className="text-xs text-cohab-muted mt-1">
                  {messageTime(m.created_at)}
                  {mine && m.is_read ? ' · Read' : ''}
                </span>
              </MessageEnter>
            )
          })}
        </div>
      </div>

      <div className="border-t border-cohab-border bg-cohab-card p-3 pb-[calc(12px+env(safe-area-inset-bottom))] sm:p-4">
        {showLatest && <button onClick={jumpToLatest} className="block mx-auto mb-2 text-sm font-bold text-cohab-primary">Jump to latest ↓</button>}
        <form onSubmit={submit} className="flex items-end gap-2">
          <textarea
            aria-label={`Message ${firstName}`}
            placeholder={`Message ${firstName}…`}
            value={draft}
            rows={1}
            maxLength={2000}
            readOnly={sendMutation.isPending}
            onChange={e => { setDraft(e.target.value); setSendError(null) }}
            onKeyDown={e => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia('(pointer: fine)').matches) {
                e.preventDefault()
                e.currentTarget.form?.requestSubmit()
              }
            }}
            className="flex-1 min-w-0 min-h-12 max-h-32 [field-sizing:content] border border-cohab-border rounded-3xl bg-cohab-bg py-3 px-4 text-base text-cohab-ink resize-none"
          />
          <Button type="submit" aria-label="Send" disabled={!draft.trim()} loading={sendMutation.isPending} className="size-12 px-0 sm:w-auto sm:px-5 disabled:opacity-60" icon={<SendHorizontal className="size-5" aria-hidden />}>
            <span className="hidden sm:inline">Send</span>
          </Button>
        </form>
        {sendError && <p role="alert" className="text-sm text-cohab-accent pt-2">{sendError}</p>}
        <Dialog open={!!warning} onClose={() => setWarning(null)} title="Share contact details?">
          <p className="mb-4 text-sm">{warning?.message}</p>
          <div className="flex flex-col gap-2">
            <Link to={contactUrl} className={buttonVariants()}>Share contact instead</Link>
            <Button variant="secondary" onClick={() => setWarning(null)}>Edit message</Button>
            <Button variant="danger" disabled={sendMutation.isPending} onClick={() => warning && sendMutation.mutate({ body: warning.body, confirm: true })}>Send anyway</Button>
          </div>
        </Dialog>
      </div>
    </section>
  )
}
