import { useQuery } from '@tanstack/react-query'
import { chatApi } from '@/api/chat'
import { useSession } from './useSession'

export function canChatWith(state: string) {
  return ['mutual', 'chatting', 'contact_shared', 'cohabiting'].includes(state)
}

export function useThreads(poll = false) {
  const { data: user } = useSession()
  return useQuery({
    queryKey: ['threads', user?.id],
    queryFn: chatApi.threads,
    enabled: user?.verification_status === 'verified',
    refetchOnWindowFocus: true,
    staleTime: 5_000,
    refetchInterval: poll ? 15_000 : false,
  })
}
