import { Link } from 'react-router-dom'
import { Bookmark, MessageCircle, UserRound, Users, GraduationCap } from 'lucide-react'
import { cn } from '@/lib/utils'

const tabs = [
  { to: '/matches', label: 'Matches', Icon: Users },
  { to: '/saved', label: 'Saved', Icon: Bookmark },
  { to: '/chats', label: 'Chats', Icon: MessageCircle },
  { to: '/campus', label: 'Campus', Icon: GraduationCap },
  { to: '/profile', label: 'Profile', Icon: UserRound },
]

export function MemberNav({ active, unread, mobile = false }: { active: string; unread: number; mobile?: boolean }) {
  return (
    <nav aria-label="Main" className={mobile
      ? 'cohab-desktop:hidden fixed inset-x-0 bottom-0 z-40 border-t border-cohab-border bg-cohab-card/95 backdrop-blur-xl pb-[env(safe-area-inset-bottom)]'
      : 'hidden cohab-desktop:block ml-4'}>
      <div className={mobile ? 'grid grid-cols-5 max-w-lg mx-auto px-1 py-1.5' : 'flex gap-1'}>
        {tabs.map(({ to, label, Icon }) => {
          const selected = active === to
          const count = to === '/chats' ? unread : 0
          return (
            <Link
              key={to}
              to={to}
              aria-label={count > 0 ? `${label}, ${count} unread ${count === 1 ? 'message' : 'messages'}` : label}
              aria-current={selected ? 'page' : undefined}
              className={cn(
                'member-tab cohab-press flex items-center justify-center font-bold transition-colors',
                mobile ? 'flex-col gap-1 rounded-2xl text-[12px] max-[350px]:text-[11px] h-[52px]' : 'rounded-full gap-2 text-sm px-2 min-[1360px]:px-3.5 h-10',
                selected ? 'bg-cohab-tint text-cohab-primary' : 'text-cohab-muted hover:bg-cohab-row-tint hover:text-cohab-ink',
              )}
            >
              <span className="relative">
                <Icon className={mobile ? 'size-5' : 'size-[17px]'} strokeWidth={selected ? 2.5 : 2} aria-hidden />
                {count > 0 && (
                  <span className={cn('absolute rounded-full bg-cohab-sun text-cohab-on-sun text-[11px] leading-[18px] min-w-[18px] px-1 text-center', mobile ? '-top-1 left-4' : '-top-2 -left-3')}>
                    {count > 99 ? '99+' : count}
                  </span>
                )}
              </span>
              {label}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
