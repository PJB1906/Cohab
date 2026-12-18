import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { authApi } from '@/api/auth'
import { android, clearDrafts } from '@/android'
import { useSetSession } from '@/hooks/useSession'
import { Avatar } from '@/components/ui/avatar'
import type { UserOut } from '@/api/types'
import { cn } from '@/lib/utils'

export function AccountMenu({ user }: { user: UserOut }) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const setSession = useSetSession()

  useEffect(() => {
    if (!open) return
    function onClickOutside(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false)
    }
    function onEscape(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onClickOutside)
    document.addEventListener('keydown', onEscape)
    return () => {
      document.removeEventListener('mousedown', onClickOutside)
      document.removeEventListener('keydown', onEscape)
    }
  }, [open])

  async function handleLogout() {
    setOpen(false)
    try {
      await authApi.logout()
    } catch (error) {
      if (!android) throw error
    } finally {
      if (android) await import('@/device').then(m => m.device.clearSession()).catch(() => {})
      queryClient.clear()
      clearDrafts()
      setSession(null)
      navigate('/login', { replace: true })
    }
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="cohab-press inline-grid size-11 place-items-center rounded-full cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-cohab-primary"
        aria-label="Account menu"
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <Avatar name={user.full_name} src={user.avatar_url} size={30} />
      </button>
      <div
        role="menu"
        className={cn(
          'absolute right-0 top-[calc(100%+8px)] w-64 max-w-[calc(100vw-24px)] max-h-[calc(100dvh-90px)] overflow-y-auto rounded-2xl border border-cohab-border bg-cohab-card shadow-lg py-1.5 z-50',
          'origin-top-right transition duration-150 ease-out',
          open ? 'opacity-100 scale-100 pointer-events-auto' : 'invisible opacity-0 scale-95 pointer-events-none',
        )}
      >
        <div className="px-4 py-2.5 border-b border-cohab-border-soft">
          <div className="text-sm font-semibold text-cohab-ink truncate">{user.full_name}</div>
          <div className="text-xs text-cohab-muted truncate mt-0.5">{user.email}</div>
        </div>
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            setOpen(false)
            navigate('/profile')
          }}
          className="w-full min-h-11 text-left px-4 py-2 text-sm text-cohab-ink hover:bg-cohab-tint transition-colors"
        >
          Profile
        </button>
        {!android && <button role="menuitem" type="button" className="w-full min-h-11 text-left px-4 py-2 text-sm font-medium hover:bg-cohab-tint"
          onClick={() => navigate('/download')}>Get the Android app</button>}
        <button
          type="button"
          role="menuitem"
          onClick={handleLogout}
          className="w-full min-h-11 text-left px-4 py-2 text-sm text-cohab-accent hover:bg-cohab-accent-tint transition-colors border-t border-cohab-border-soft"
        >
          Log out
        </button>
      </div>
    </div>
  )
}
