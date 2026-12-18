import { Attachments } from './Attachments'
import { android, feedback } from '@/android'
import { Household } from './Household'
import { Planning } from './Planning'
import { cardHeading, icebreakers, type Plan } from './planningTools'
import type { ChatMessage } from '@/api/types'
import { ClipboardList, MoreHorizontal, Paperclip, Pin } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { chatApi, PiiInterruptError } from '@/api/chat'
import { useThreads } from '@/hooks/useThreads'
import { api, ApiError } from '@/api/client'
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

  const [tool, open] = useState<'plan' | 'media' | 'pins' | 'home'>()
  const [selected, select] = useState<ChatMessage>()
  const [reply, replyTo] = useState<ChatMessage>()
  const composer = useRef<HTMLTextAreaElement>(null)
  const [photo, viewPhoto] = useState('')
  const key = me && android ? 'cohab.draft.chat.' + me.id + '.' + matchId : ''
  const [draft, setDraft] = useState(() => {
    try { return key ? localStorage.getItem(key) ?? '' : '' } catch { return '' }
  })
  useEffect(() => {
    if (!key) return
    try {
      if (draft) localStorage.setItem(key, draft)
      else localStorage.removeItem(key)
    } catch { /* Keep the in-memory draft. */ }
  }, [draft, key])
  const [warning, setWarning] = useState<{ message: string; body: string } | null>(null)
  const [sendError, setSendError] = useState<string | null>(null)

  const { data: threads, isError: inboxFailed, isLoading: loadingInbox } = useThreads()
  const match = threads?.find((t) => t.match_id === matchId)

  const {
    data: messages,
    isLoading,
    isError: messagesFailed,
  } = useQuery({
    queryKey: ['chat', matchId, 'messages'],
    queryFn: () => chatApi.list(matchId),
    enabled: Boolean(match),
    // Stop polling once a request has failed (a bad link would otherwise hit
    // the API every three seconds forever).
    refetchInterval: (q) => (q.state.status === 'error' ? false : 3000),
  })

  const plan = useQuery({
    queryKey: ['chat', matchId, 'plan'],
    queryFn: () => api.get<Plan>('/member/' + matchId + '/plan'),
    enabled:
      !!match && (messages?.length === 0 || !!messages?.some((m) => m.body.startsWith('Our Cohab match · '))),
  })
  const edit = useMutation({
    mutationFn: (change: object) => api.patch('/member/' + matchId + '/message/' + selected!.id, change),
    onSuccess: () => {
      select(undefined)
      queryClient.invalidateQueries({ queryKey: ['chat', matchId, 'messages'] })
    },
  })
  const pinned = messages?.filter((m) => m.pinned) ?? []
  function insert(text: string) {
    open(undefined)
    setDraft((prev) => (prev ? prev + '\n' + text : text))
    window.setTimeout(() => composer.current?.focus(), 60)
  }
  const sendMutation = useMutation({
    mutationFn: (opts: { body: string; confirm?: boolean }) =>
      chatApi.send(matchId, opts.body, opts.confirm, reply?.id),
    onSuccess: () => {
      atBottom.current = true
      feedback()
      setDraft('')
      replyTo(undefined)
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
  const unread = messages?.some((m) => m.sender_id === match?.candidate_id && !m.is_read)
  const upTo = unread ? latest?.created_at : undefined

  useEffect(() => {
    if (!upTo || showLatest || messagesFailed) return
    const recordRead = () => {
      if (document.visibilityState !== 'visible' || !atBottom.current) return
      chatApi
        .markRead(matchId, upTo)
        .then(() => {
          queryClient.invalidateQueries({ queryKey: ['chat', matchId, 'messages'] })
          queryClient.invalidateQueries({ queryKey: ['threads'] })
        })
        .catch(() => {})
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
        <Link to="/chats" className="text-cohab-primary font-bold">
          Back to your chats
        </Link>
      </div>
    )
  }
  if (isLoading || !match)
    return (
      <p role="status" className="p-6">
        Loading conversation…
      </p>
    )

  const firstName = match.candidate_name.split(' ')[0]
  const contactUrl = `/matches/${matchId}/contact-share`
  const shared = ['contact_shared', 'cohabiting'].includes(match.state)
  return (
    <section className="h-full flex flex-col min-h-0 min-w-0">
      <div className="flex items-center gap-1.5 sm:gap-3 px-2 sm:px-5 py-3 border-b border-cohab-border-soft">
        <Link
          to="/chats"
          aria-label="Back to chats"
          className="size-11 grid place-items-center cohab-desktop:hidden shrink-0"
        >
          <ArrowLeft className="size-5" aria-hidden />
        </Link>
        <Link
          to={`/matches/${matchId}`}
          className="flex gap-2.5 items-center flex-1 min-w-0 group"
          aria-label={`View match with ${match.candidate_name}`}
        >
          <Avatar name={match.candidate_name} src={match.avatar_url} size={40} />
          <div className="min-w-0">
            <h2 className="font-bold truncate group-hover:underline">{match.candidate_name}</h2>
            <p className="text-[13px] text-cohab-primary font-medium truncate">View match →</p>
          </div>
        </Link>
        <Link
          to={contactUrl}
          aria-label={shared ? 'View contact' : 'Share contact'}
          className="shrink-0 flex items-center justify-center gap-2 h-11 min-w-11 sm:px-4 text-cohab-ink bg-cohab-row-tint border border-cohab-border rounded-full text-sm font-semibold"
        >
          <Phone className="size-4" aria-hidden />
          <span className="hidden sm:inline">{shared ? 'View contact' : 'Share contact'}</span>
        </Link>
        <SafetyActions compact userId={match.candidate_id} userName={match.candidate_name} />
      </div>
      <div className="flex flex-wrap items-center gap-x-3 border-b border-cohab-border-soft px-4 shrink-0">
        <button
          className="inline-flex items-center gap-1.5 min-h-11 text-sm text-cohab-primary font-bold"
          onClick={() => open('plan')}
        >
          <ClipboardList size={16} />
          Plan together
        </button>
        {match.state === 'cohabiting' && (
          <button className="text-sm font-bold min-h-11 text-cohab-primary" onClick={() => open('home')}>
            Household
          </button>
        )}
        {pinned.length > 0 && (
          <button
            className="inline-flex items-center gap-1.5 min-h-11 text-xs font-bold ml-auto"
            onClick={() => open('pins')}
          >
            <Pin size={14} />
            {pinned.length} pinned
          </button>
        )}
      </div>
      <div
        ref={log}
        role="log"
        aria-label="Messages"
        onScroll={(e) => {
          const el = e.currentTarget
          atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48
          if (atBottom.current) setShowLatest(false)
        }}
        className="flex-1 min-h-0 overflow-y-auto overscroll-contain bg-cohab-thread-bg p-4 sm:p-6"
      >
        <p className="text-center text-xs mb-5 max-w-md mx-auto text-cohab-muted">
          Moderators can review reported chats.{' '}
          {shared
            ? 'You’ve both agreed to share contact details.'
            : 'Use Share contact to exchange numbers by mutual consent.'}
        </p>
        <div className="flex flex-col gap-3">
          {messages?.length === 0 && (
            <div className="flex flex-col items-center gap-3 py-6 text-center">
              <Illustration name="say-hi" className="w-[180px] h-[124px]" />
              <p className="font-bold text-lg text-cohab-ink break-words max-w-full">Say hello to {firstName}</p>
              <p className="text-sm">Try a question to get started.</p>
              {icebreakers(plan.data).map((prompt) => (
                <button
                  key={prompt}
                  disabled={sendMutation.isPending}
                  onClick={() => insert(prompt)}
                  className="bg-cohab-card rounded-2xl border border-cohab-border px-4 py-3 text-sm font-semibold hover:border-cohab-primary"
                >
                  {prompt}
                </button>
              ))}
            </div>
          )}
          {messages?.map((m) => {
            const mine = m.sender_id === me?.id
            const original = m.reply_id ? messages.find((x) => x.id === m.reply_id) : undefined
            const src = '/api/member/' + matchId + '/media/' + m.id
            const payment =
              /\b(pay|send|transfer|advance|deposit|upi|qr code|booking fee|token money)\b/i.test(m.body) &&
              /₹|\d{3}|urgent|now|immediately|before|upi|qr code|reserve|book/i.test(m.body)
            return (
              <MessageEnter
                key={m.id}
                id={m.id}
                mine={mine}
                firstPaint={firstPaintRef.current}
                className={cn(
                  'flex flex-col max-w-[80%] cohab-desktop:max-w-[62%]',
                  mine ? 'self-end items-end' : 'self-start items-start',
                )}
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
                  {original && (
                    <blockquote className="border-l-2 pl-2 mb-2 text-sm opacity-85 line-clamp-2">
                      {original.body}
                    </blockquote>
                  )}
                  {m.media_type === 'image/jpeg' ? (
                    <button onClick={() => viewPhoto(src)}>
                      <img
                        src={src}
                        alt="Shared room photo"
                        className="max-h-60 rounded-xl"
                        onLoad={() => {
                          if (atBottom.current) jumpToLatest()
                        }}
                      />
                    </button>
                  ) : m.media_type ? (
                    <audio controls preload="none" className="w-[min(55vw,276px)]" src={src} />
                  ) : plan.data && m.body.startsWith(cardHeading(plan.data)) ? (
                    <Link className="block rounded-xl p-3 border border-current" to={'/matches/' + matchId}>
                      <strong>{m.body.split('\n')[0]}</strong>
                      <br />
                      {m.body.split('\n').slice(1).join('\n')}
                    </Link>
                  ) : (
                    m.body
                  )}
                </div>
                {payment && (
                  <p className="text-xs mt-2 p-2 rounded-lg bg-cohab-tint text-cohab-ink">
                    Payment mentioned. See the room in person and verify the person collecting payment before
                    sending money.
                  </p>
                )}
                <div className="flex gap-2 items-center text-xs text-cohab-muted">
                  {m.pinned && <Pin size={14} aria-label="Pinned" />}
                  <button
                    className="inline-flex items-center min-h-9 gap-1 text-sm"
                    aria-label={'Actions for ' + m.body.slice(0, 32)}
                    onClick={() => {
                      edit.reset()
                      select(m)
                    }}
                  >
                    {Object.values(m.reactions).join(' ')}
                    <MoreHorizontal size={17} />
                  </button>
                  <span>
                    {messageTime(m.created_at)}
                    {mine && m.is_read ? ' · Read' : ''}
                  </span>
                </div>
              </MessageEnter>
            )
          })}
        </div>
      </div>

      <div className="border-t border-cohab-border bg-cohab-card p-3 pb-[calc(12px+env(safe-area-inset-bottom))] sm:p-4">
        {showLatest && (
          <button onClick={jumpToLatest} className="block mx-auto mb-2 text-sm font-bold text-cohab-primary">
            Jump to latest ↓
          </button>
        )}
        {reply && (
          <div className="flex items-center gap-3 text-sm mb-2">
            <span className="truncate">Replying to {reply.body}</span>
            <button className="ml-auto text-cohab-primary" onClick={() => replyTo(undefined)}>
              Cancel
            </button>
          </div>
        )}
        <form onSubmit={submit} className="flex items-end gap-2">
          <button
            type="button"
            aria-label="Photo or voice note"
            className="shrink-0 w-9 h-12 grid place-items-center"
            onClick={() => open('media')}
          >
            <Paperclip size={21} />
          </button>
          <textarea
            ref={composer}
            aria-label={`Message ${firstName}`}
            placeholder={`Message ${firstName}…`}
            value={draft}
            rows={1}
            maxLength={2000}
            readOnly={sendMutation.isPending}
            onChange={(e) => {
              setDraft(e.target.value)
              setSendError(null)
            }}
            onKeyDown={(e) => {
              if (
                e.key === 'Enter' &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing &&
                window.matchMedia('(pointer: fine)').matches
              ) {
                e.preventDefault()
                e.currentTarget.form?.requestSubmit()
              }
            }}
            className="flex-1 min-w-0 min-h-12 max-h-32 [field-sizing:content] border border-cohab-border rounded-3xl bg-cohab-bg py-3 px-4 text-base text-cohab-ink resize-none"
          />
          <Button
            type="submit"
            aria-label="Send"
            disabled={!draft.trim()}
            loading={sendMutation.isPending}
            className="size-12 px-0 sm:w-auto sm:px-5 disabled:opacity-60"
            icon={<SendHorizontal className="size-5" aria-hidden />}
          >
            <span className="hidden sm:inline">Send</span>
          </Button>
        </form>
        {sendError && (
          <p role="alert" className="text-sm text-cohab-accent pt-2">
            {sendError}
          </p>
        )}
        <Dialog open={!!selected} title="Message actions" onClose={() => select(undefined)}>
          {selected && (
            <div className="space-y-3">
              <p className="text-sm line-clamp-2 break-words">{selected.body}</p>
              <div className="flex gap-2">
                {['👍', '❤️', '😂', '✅'].map((emoji) => {
                  const mine = selected.reactions[me?.id ?? ''] === emoji
                  return (
                    <button
                      key={emoji}
                      disabled={edit.isPending}
                      className="size-11 text-xl rounded-full bg-cohab-bg aria-pressed:bg-cohab-tint"
                      aria-pressed={mine}
                      onClick={() => edit.mutate({ action: 'react', reaction: mine ? '' : emoji })}
                    >
                      {emoji}
                    </button>
                  )
                })}
              </div>
              <div className="flex gap-2 flex-wrap">
                <Button
                  variant="secondary"
                  onClick={() => {
                    replyTo(selected)
                    select(undefined)
                    window.setTimeout(() => composer.current?.focus(), 60)
                  }}
                >
                  Reply
                </Button>
                <Button
                  loading={edit.isPending}
                  onClick={() => edit.mutate({ action: 'pin', pinned: !selected.pinned })}
                >
                  {selected.pinned ? 'Unpin' : 'Pin for both'}
                </Button>
              </div>
              {edit.error && <p role="alert">{edit.error.message}</p>}
            </div>
          )}
        </Dialog>
        <Dialog
          open={!!tool}
          title={
            tool === 'home'
              ? 'Our household'
              : tool === 'plan'
                ? 'Plan together'
                : tool === 'pins'
                  ? 'Pinned messages'
                  : 'Add an attachment'
          }
          onClose={() => open(undefined)}
          className="cohab-desktop:max-w-xl"
        >
          {tool === 'home' && <Household mid={matchId} />}
          {tool === 'plan' && <Planning mid={matchId} draft={insert} />}
          {tool === 'media' && (
            <Attachments
              mid={matchId}
              done={() => {
                open(undefined)
                atBottom.current = true
              }}
            />
          )}
          {tool === 'pins' &&
            pinned.map((m) => (
              <button
                key={m.id}
                className="w-full text-left text-sm border-b border-cohab-border py-3 break-words"
                onClick={() => {
                  open(undefined)
                  select(m)
                }}
              >
                {m.body}
              </button>
            ))}
        </Dialog>
        <Dialog
          open={!!photo}
          title="Shared photo"
          onClose={() => viewPhoto('')}
          className="cohab-desktop:max-w-3xl"
        >
          {photo && <img alt="Shared attachment" src={photo} className="w-full max-h-[70dvh] object-contain" />}
        </Dialog>
        <Dialog open={!!warning} onClose={() => setWarning(null)} title="Share contact details?">
          <p className="mb-4 text-sm">{warning?.message}</p>
          <div className="flex flex-col gap-2">
            <Link to={contactUrl} className={buttonVariants()}>
              Share contact instead
            </Link>
            <Button variant="secondary" onClick={() => setWarning(null)}>
              Edit message
            </Button>
            <Button
              variant="danger"
              disabled={sendMutation.isPending}
              onClick={() => warning && sendMutation.mutate({ body: warning.body, confirm: true })}
            >
              Send anyway
            </Button>
          </div>
        </Dialog>
      </div>
    </section>
  )
}
