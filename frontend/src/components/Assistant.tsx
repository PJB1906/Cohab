import { useEffect, useState } from 'react'
import { MessageCircleQuestion } from 'lucide-react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { api } from '@/api/client'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { Dialog } from './ui/dialog'

const actions = {
  summary: ['Explain our fit', 'Only saved habit scores are shared with the AI service.'],
  coach: ['Suggest questions', 'Only saved habit scores are shared with the AI service.'],
  search: [
    'Ask Cohab',
    'Only your search text is shared with the AI service. Leave out names, contacts, exact addresses, passwords, codes, IDs and private messages.',
  ],
  agreement: ['Draft house rules', 'Only terms you both selected are shared with the AI service.'],
  listing: [
    'Draft room description',
    'Only rent, deposit, room type and amenities are shared with the AI service.',
  ],
}
export type SearchResult = { ids: string[]; filters: Record<string, string | number> }
export function Assistant({
  task,
  mid,
  ids,
  listing,
  onSearch,
  onDraft,
}: {
  task: keyof typeof actions
  mid?: string
  ids?: string[]
  listing?: unknown
  onSearch?: (results: SearchResult) => void
  onDraft?: (text: string) => void
}) {
  const [open, set] = useState(false)
  // Only the frequently used search sheet is prepared. Never start a model
  // request or load settings just because the browser has spare time.
  const [prepared, prepare] = useState(false)
  useEffect(() => {
    if (task !== 'search' || !window.requestIdleCallback) return
    const idle = window.requestIdleCallback(() => prepare(true))
    return () => window.cancelIdleCallback(idle)
  }, [task])
  const [query, enter] = useState('')
  const [title, details] = actions[task]
  const settings = useQuery({
    queryKey: ['assistant-available'],
    queryFn: async () => (await api.get<{ ai: boolean }>('/member/settings')).ai,
    staleTime: 10 * 60_000,
    enabled: open,
  })
  const ai = useMutation({
    mutationFn: () =>
      api.post<SearchResult & { text?: string }>('/member/assist', {
        task,
        mid,
        ids,
        listing,
        query,
        consent: true,
      }),
    onSuccess: (result) => {
      if (onSearch) {
        onSearch(result)
        set(false)
      }
    },
  })
  return (
    <>
      <button
        type="button"
        className="inline-flex items-center gap-1.5 text-cohab-primary bg-cohab-tint rounded-full px-3 min-h-11 text-sm font-bold hover:underline"
        onClick={() => {
          ai.reset()
          set(true)
        }}
      >
        <MessageCircleQuestion size={16} />
        {title}
      </button>
      <Dialog open={open} prepared={prepared} title={title} onClose={() => set(false)} className="cohab-desktop:max-w-lg">
        <div className="space-y-4">
          {task === 'search' && (
            <label className="block font-medium text-sm">
              Search your current matches
              <Input
                className="mt-2"
                placeholder="Quiet, vegetarian, under ₹12,000"
                maxLength={250}
                value={query}
                onChange={(e) => enter(e.target.value)}
              />
              <span className="block text-sm font-normal text-cohab-muted mt-2">
                Try rent, area, room type, diet, noise, bedtime or campus distance. “Near campus” uses 3 km.
              </span>
            </label>
          )}
          {settings.data ? (
            <p className="text-[13px] leading-relaxed text-cohab-muted">
              Use this optional tool to share the following with Groq. {details} Check suggestions for errors.
            </p>
          ) : (
            <p className="text-sm" role="status">
              {settings.isLoading
                ? 'Checking availability…'
                : settings.isError
                  ? 'Unable to check availability. Try again later.'
                  : 'Suggestions are unavailable right now.'}
            </p>
          )}
          {ai.error && (
            <p role="alert" className="text-sm text-cohab-accent">
              {ai.error.message}
            </p>
          )}
          {ai.data?.text && (
            <p className="rounded-xl bg-cohab-bg p-4 whitespace-pre-line text-sm break-words">{ai.data.text}</p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              disabled={!settings.data || (task === 'search' && !query.trim())}
              loading={ai.isPending}
              onClick={() => ai.mutate()}
            >
              {ai.data ? 'Try again' : task === 'search' ? 'Ask' : task === 'summary' ? 'Explain' : title}
            </Button>
            {ai.data?.text && onDraft && (
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  onDraft(ai.data!.text!)
                  set(false)
                }}
              >
                Use draft
              </Button>
            )}
          </div>
        </div>
      </Dialog>
    </>
  )
}
