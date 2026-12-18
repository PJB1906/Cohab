import { useEffect } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useSession } from '@/hooks/useSession'
import { Logo } from '@/components/Logo'
import { ThemeSwitch } from '@/components/ThemeSwitch'
import { Roofline } from '@/components/Roofline'
import { ChartColumn, FlaskConical, ShieldCheck } from 'lucide-react'
import { useThreads } from '@/hooks/useThreads'
import { Notifications } from './Notifications'
import { MemberNav } from '@/components/BottomNav'
import { BackButton } from '@/components/BackButton'
import { AccountMenu } from '@/components/AccountMenu'
import { PageTransition } from '@/components/motion/PageTransition'
import { ScrollProgress } from '@/components/motion/ScrollProgress'
import { cn } from '@/lib/utils'

function navLinkClass({ isActive }: { isActive: boolean }) {
  // Daylight nav (D-14.24): the active section is a cobalt-tinted pill.
  return cn(
    'cohab-press h-9 px-2 min-[1360px]:px-3.5 rounded-full inline-flex items-center gap-2 text-[14px] font-bold transition-colors [&>svg]:size-[16px]',
    isActive ? 'bg-cohab-tint text-cohab-primary' : 'text-cohab-muted hover:bg-cohab-tint hover:text-cohab-ink',
  )
}

export function AppShell({ children, hideBottomNav }: { children: React.ReactNode; hideBottomNav?: boolean }) {
  const { data: user } = useSession()
  const { pathname, search, hash, state } = useLocation()
  const navigate = useNavigate()
  const saved = state?.saved
  useEffect(() => {
    if (!saved) return
    const timer = window.setTimeout(() => {
      navigate({ pathname, search, hash }, { replace: true, state: { ...state, saved: undefined } })
    }, 3000)
    return () => window.clearTimeout(timer)
  }, [hash, navigate, pathname, saved, search, state])

  const { data: threads } = useThreads(true)
  const unread = threads?.reduce((sum, t) => sum + t.unread_count, 0) ?? 0
  const inThread = /^\/matches\/[^/]+\/chat$/.test(pathname)
  const active = inThread || pathname.endsWith('/contact-share') ? '/chats' : '/' + pathname.split('/')[1]

  return (
    <div className={cn(!inThread && 'min-h-dvh', !hideBottomNav && 'pb-[calc(80px+env(safe-area-inset-bottom))] cohab-desktop:pb-0')}>
      <Roofline className="fixed inset-x-0 bottom-0 h-[130px] cohab-desktop:h-[170px] w-full -z-10" />
      <header className={cn(hideBottomNav && 'hidden cohab-desktop:block', "sticky top-0 z-40 bg-cohab-card/80 backdrop-blur-xl backdrop-saturate-150 border-b border-cohab-border-soft")}>
        <ScrollProgress />
        <div className="max-w-[1440px] mx-auto px-4 cohab-desktop:px-6 h-14 cohab-desktop:h-[60px] flex items-center gap-1.5 sm:gap-3 cohab-desktop:gap-2 min-[1360px]:gap-4">
          <BackButton pathname={pathname} />
          {/* The wordmark is the app's "home" affordance on both breakpoints —
              it goes to /matches, which is what "/" redirects to (App.tsx). */}
          <Link
            to="/matches"
            aria-label="Cohab — go to your matches"
            className="flex items-center gap-6 cohab-desktop:gap-[34px] transition-opacity hover:opacity-70 cohab-press"
          >
            <Logo className="max-[460px]:[&>span:last-child]:hidden max-[390px]:[&>span>span]:hidden" />
          </Link>
          <MemberNav active={active} unread={unread} />
          {user?.is_moderator && (
            <nav aria-label="Moderator tools" className="hidden cohab-desktop:flex items-center gap-1">
              <NavLink to="/moderation" className={navLinkClass}>
                <ShieldCheck aria-hidden />
                Moderation
              </NavLink>
              <NavLink to="/analytics" className={navLinkClass}>
                <ChartColumn aria-hidden />
                Analytics
              </NavLink>
              <NavLink to="/evidence" className={navLinkClass}>
                <FlaskConical aria-hidden />
                Evidence
              </NavLink>
            </nav>
          )}
          <div className="flex-1" />
          {user?.verification_status==='verified'&&<Notifications/>}
          <ThemeSwitch />
          {user && <AccountMenu user={user} />}
        </div>
      </header>
      {saved && (
        <div role="status" className="fixed bottom-[calc(84px+env(safe-area-inset-bottom))] cohab-desktop:bottom-6 inset-x-0 z-50 flex justify-center pointer-events-none">
          <span className="text-sm font-semibold bg-cohab-ink text-cohab-bg rounded-full shadow-lg px-5 py-3">{saved}</span>
        </div>
      )}
      <main>
        <PageTransition>{children}</PageTransition>
      </main>
      {!hideBottomNav && <MemberNav active={active} unread={unread} mobile />}
    </div>
  )
}
