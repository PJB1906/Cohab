import { Navigate, useLocation } from 'react-router-dom'
import { useSession } from '@/hooks/useSession'

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation()
  const { data: user, isLoading, isPending, isError, refetch } = useSession()
  if (!user && (isError || (isPending && !isLoading))) {
    return <div role="alert" className="min-h-dvh grid place-content-center text-center p-6">
      <p>Connect to the internet to open Cohab.</p>
      <button className="py-3 text-cohab-primary font-bold" onClick={() => refetch()}>Try again</button>
    </div>
  }

  if (isLoading) {
    return <div className="min-h-screen flex items-center justify-center text-cohab-muted">Loading…</div>
  }
  if (!user) {
    return <Navigate to="/login" state={{ from: pathname }} replace />
  }
  return <>{children}</>
}
