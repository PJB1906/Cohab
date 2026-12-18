import { useQuery } from '@tanstack/react-query'
import { api } from '@/api/client'
import type { MatchListItem } from '@/api/types'

export type Preview = {
  scores: Record<string, number>
  institution: string
  recent: boolean
  verified_id: boolean
  verified_room: boolean
  deposit: number | null
  km: number | null
  photos: string[]
}

export const money = (amount: number) => '₹' + amount.toLocaleString('en-IN')
export const rent = (m: MatchListItem) =>
  money(m.budget_min) + (m.budget_max !== m.budget_min ? '–' + money(m.budget_max) : '')
export function date(m: MatchListItem) {
  const iso = m.listing_available_from || m.move_in_date
  return iso
    ? new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : 'Ask'
}

export function usePreviews(items: MatchListItem[]) {
  const ids = items.map((m) => m.match_id)
  return useQuery({
    queryKey: ['previews', ids],
    enabled: !!ids.length,
    staleTime: 60_000,
    queryFn: async () => {
      const result: Record<string, Preview> = {}
      for (let i = 0; i < ids.length; i += 30)
        Object.assign(result, await api.post('/member/preview', { ids: ids.slice(i, i + 30) }))
      return result
    },
  })
}

export function summary(m: MatchListItem) {
  return rent(m) + ' / month · ' + date(m)
}
