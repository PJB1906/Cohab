import { Roofline } from '@/components/Roofline'
import { AuthStage } from './AuthStage'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { LoginForm } from './LoginForm'
import { lazy } from 'react'
import { StepTransition } from '@/components/motion/StepTransition'

const SignUpWizard = lazy(() => import('./SignUpWizard').then(m => ({ default: m.SignUpWizard })))

export function AuthShell({
  children,
  /** Trims the desktop top padding for the one step tall enough to need it.
   * The signup account form overflows a laptop viewport, so pixels above its
   * heading are pixels the user has to scroll past; login, OTP and the avatar
   * step are short, and sit better with the roomier default. */
  compactTop = false,
}: {
  children: React.ReactNode
  compactTop?: boolean
}) {
  return (
    <div className="min-h-dvh flex flex-col cohab-desktop:grid cohab-desktop:grid-cols-[minmax(0,1.15fr)_minmax(480px,1fr)]">
      <AuthStage />

      <div
        className={`relative isolate flex-1 flex flex-col bg-cohab-bg px-4 sm:px-6 py-7 cohab-desktop:px-14 cohab-desktop:justify-start box-border overflow-hidden ${
          compactTop ? 'cohab-desktop:pt-12' : 'cohab-desktop:pt-20'
        }`}
      >
        <Roofline seed={19} className="absolute inset-x-0 bottom-0 h-[110px] w-full -z-10" />
        {children}
      </div>
    </div>
  )
}

export function AuthPage() {
  const navigate = useNavigate()
  const from = useLocation().state?.from
  const destination = typeof from === 'string' && /^\/(matches|chats|profile|saved)(\/|$)/.test(from) ? from : '/matches'
  // /login?mode=signup opens straight on the signup form (landing CTAs).
  const [params, setParams] = useSearchParams()
  const mode = params.get('mode') === 'signup' ? 'signup' : 'login'

  if (mode === 'login') {
    return (
      <AuthShell>
        <StepTransition step="login" className="my-auto w-full cohab-desktop:pb-10">
          <LoginForm onSwitchToSignup={() => setParams({ mode: 'signup' }, { replace: true })} onLoggedIn={() => navigate(destination, {replace:true})} />
        </StepTransition>
      </AuthShell>
    )
  }

  return (
    <SignUpWizard
      onSwitchToLogin={() => setParams({}, { replace: true })}
      onDone={(seekerType) =>
        navigate(seekerType === 'has_place' ? '/onboarding/listing' : '/onboarding/questionnaire')
      }
    />
  )
}
