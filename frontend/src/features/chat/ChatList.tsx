import { AppShell } from '@/components/AppShell'
import { Illustration } from '@/components/Illustration'
import { useThreads } from '@/hooks/useThreads'
import { Inbox } from './ThreadList'

export function ChatList() {
  const { data } = useThreads()
  return (
    <AppShell>
      <Inbox>
        <div className="hidden cohab-desktop:flex flex-col items-center justify-center gap-4 text-center px-8 bg-cohab-row-tint">
          <Illustration name="breakfast" className="w-[280px] h-[210px]" />
          <h2 className="text-[32px] font-extrabold tracking-tight">{data?.length ? 'Choose a conversation' : 'Start with a match'}</h2>
          <p className="text-base max-w-[41ch]">Talk about rent, routines and move-in dates here before deciding whether to share your number.</p>
        </div>
      </Inbox>
    </AppShell>
  )
}
