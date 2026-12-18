import { android, site } from '@/android'
import { version } from '@/features/landing/publicInfo'
import { SitePhoto } from '@/components/SitePhoto'
import { useState } from 'react'
import { authApi } from '@/api/auth'
import { ApiError } from '@/api/client'
import { useSession, useSetSession } from '@/hooks/useSession'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { PhotoUpload } from '@/components/PhotoUpload'
import { Logo } from '@/components/Logo'
import { OptionRadio } from '@/components/OptionRadio'
import { StepTransition } from '@/components/motion/StepTransition'
import { AuthShell } from './AuthPage'
import type { Gender, SeekerType } from '@/api/types'

type Step = 'seeker' | 'form' | 'otp' | 'avatar'

/** Sign-up as a short wizard: seeker type first, then the account form
 * (which now also collects gender), then OTP, then an optional avatar.
 * One `POST /auth/register` call at the end of the form step — this
 * reconciles the mockups' "which are you" moment with D-4.1
 * (gender/seeker_type belong in the register payload, not a separate
 * post-verify step). docs/DECISIONS.md D-5.1. */
export function SignUpWizard({
  onSwitchToLogin,
  onDone,
}: {
  onSwitchToLogin: () => void
  onDone: (seekerType: SeekerType) => void
}) {
  const setSession = useSetSession()
  const { data: user } = useSession()
  const [uploading, setUploading] = useState(false)
  const [step, setStep] = useState<Step>('seeker')
  const [seekerType, setSeekerType] = useState<SeekerType | null>(null)

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [gender, setGender] = useState<Gender | ''>('')
  const [phoneNumber, setPhoneNumber] = useState('')
  const [adult, confirmAge] = useState(false)
  const [accepted, accept] = useState(false)
  const [password, setPassword] = useState('')
  const [userId, setUserId] = useState<string | null>(null)

  const [otp, setOtp] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submitAccount(e: React.FormEvent) {
    e.preventDefault()
    if (!seekerType || !gender) return
    if (!adult) return setError('Confirm that you are at least 18 to join Cohab.')
    if (!accepted) return setError('Review the terms and privacy policy before continuing.')
    setBusy(true)
    setError(null)
    try {
      const res = await authApi.register({
        adult_confirmed: adult,
        terms_accepted: accepted,
        privacy_acknowledged: accepted,
        policy_version: version,
        email,
        password,
        full_name: fullName,
        gender,
        seeker_type: seekerType,
        phone_number: phoneNumber || null,
      })
      setUserId(res.user_id)
      setStep('otp')
    } catch (err) {
      // A 409 here doesn't have to be a dead end: the account may just be
      // unverified (e.g. the user closed the tab before entering the code
      // and came back). Try to recover into the OTP step rather than
      // stopping at "already registered" — docs/DECISIONS.md D-10.1.
      if (err instanceof ApiError && err.status === 409) {
        try {
          const res = await authApi.resendOtp({ email })
          setUserId(res.user_id)
          setNotice("You've already started signing up with this email — we've sent a fresh code.")
          setStep('otp')
          return
        } catch (resendErr) {
          // Only a second 409 actually means "already registered and
          // verified" — anything else (a 429 cooldown, a transient
          // network/500) is a distinct failure and shouldn't be reported
          // as if the account were the problem (found in code review).
          setError(
            resendErr instanceof ApiError && resendErr.status === 409
              ? 'This email is already registered and verified — log in instead.'
              : resendErr instanceof ApiError
                ? resendErr.message
                : 'Something went wrong',
          )
          return
        }
      }
      setError(err instanceof ApiError ? err.message : 'Something went wrong')
    } finally {
      setBusy(false)
    }
  }

  async function submitOtp(e: React.FormEvent) {
    e.preventDefault()
    if (!userId) return
    setBusy(true)
    setError(null)
    try {
      const user = await authApi.verify({ user_id: userId, code: otp })
      setSession(user)
      if (user.seeker_type === 'needs_place' || user.seeker_type === 'has_place') setSeekerType(user.seeker_type)
      setStep('avatar')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong')
    } finally {
      setBusy(false)
    }
  }

  async function resendOtp() {
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const res = await authApi.resendOtp({ email })
      setUserId(res.user_id)
      setNotice('A new code is on its way.')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not resend the code')
    } finally {
      setBusy(false)
    }
  }

  if (step === 'seeker') {
    const choices = [
      { type: 'needs_place', title: 'I need a room', image: 'room-plants',
        description: 'Meet students with a room or look for a place together.' },
      { type: 'has_place', title: 'I have a room', image: 'living-bright',
        description: 'List your room and meet students looking to move in.' },
    ] as const
    return (
      <div className="min-h-dvh">
        <header className="mx-auto flex items-center max-w-[1180px] py-4 px-4 sm:px-6">
          <Logo pilot={false} />
        </header>
        <StepTransition step="seeker">
          <main className="mx-auto w-full max-w-[860px] px-4 sm:px-6 py-5 sm:py-12">
            <p className="label text-cohab-primary mb-3">Join Cohab</p>
            <h1 className="poster text-[42px] sm:text-[62px]">What do you need?</h1>
            <p className="mt-3 mb-6 text-[15px]">Choose the option that fits your housing plans.</p>
            <div className="grid sm:grid-cols-2 gap-3 sm:gap-5">
              {choices.map(choice => (
                <OptionRadio key={choice.type} selected={seekerType === choice.type}
                  onClick={() => setSeekerType(choice.type)}
                  className="relative p-3 sm:p-4 cohab-desktop:p-4 hover:border-cohab-primary [&>span:first-child]:absolute [&>span:first-child]:top-5 [&>span:first-child]:right-5 [&>span:first-child]:size-5">
                  <span className="flex gap-3 items-center sm:block">
                    <SitePhoto sizes="(min-width: 640px) 400px, 26vw" className="w-[28%] h-24 sm:w-full sm:h-48 rounded-xl object-cover" alt="" src={'/photos/' + choice.image + '.webp'} />
                    <span className="block pr-6 sm:pr-0 sm:pt-4 sm:pb-1">
                      <strong className="block text-base sm:text-xl">{choice.title}</strong>
                      <span className="block text-sm leading-snug mt-1 text-cohab-muted">{choice.description}</span>
                    </span>
                  </span>
                </OptionRadio>
              ))}
            </div>
            <div className="flex flex-col sm:flex-row-reverse items-center justify-between mt-6 gap-4">
              <Button arrow className="w-full sm:w-auto" disabled={!seekerType} onClick={() => setStep('form')}>Continue</Button>
              <p className="text-sm">Already have an account? <button onClick={onSwitchToLogin} className="text-cohab-primary font-bold min-h-11">Log in</button></p>
            </div>
          </main>
        </StepTransition>
      </div>
    )
  }

  if (step === 'form') {
    return (
      <AuthShell compactTop>
        <StepTransition step="form">
        <form onSubmit={submitAccount} className="flex flex-1 flex-col">
          <Button
            type="button"
            variant="ghost"
            onClick={() => setStep('seeker')}
            className="mb-3 self-start px-2 -ml-2"
          >
            ← Back
          </Button>

          <h2 className="poster text-[44px] cohab-desktop:text-[52px] mb-3">
            Create your account
          </h2>
          <p className="text-[15px] cohab-desktop:text-[13px] leading-[1.5] cohab-desktop:leading-[1.45] text-cohab-muted mb-5 cohab-desktop:mb-7">
            <span className="cohab-desktop:hidden">
              Cohab is open to verified students. Nothing is visible to anyone until you finish
              setting up.
            </span>
            <span className="hidden cohab-desktop:inline">
              Use your institutional email — it's how we verify you belong to the campus.
            </span>
          </p>

          <Label htmlFor="su-name">Full name</Label>
          <Input
            id="su-name" autoComplete="name"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="mb-4"
          />

          <Label htmlFor="su-email">Institutional email</Label>
          <Input
            id="su-email" autoComplete="email"
            type="email"
            required
            placeholder="name@msds.christuniversity.in"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mb-4 cohab-desktop:mb-1.5"
          />
          <p className="hidden cohab-desktop:block text-xs leading-[1.4] text-cohab-subtle mb-[18px]">
            Personal domains are not accepted during the pilot.
          </p>

          <Label htmlFor="su-phone">Mobile number (optional)</Label>
          <Input
            id="su-phone" autoComplete="tel" aria-describedby="phone-hint"
            type="tel"
            placeholder="+91 98XXX XXXXX"
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
            className="mb-1.5"
          />
          <p className="text-xs text-cohab-muted mb-4" id="phone-hint">Your number is shared only when you both agree.</p>

          <Label htmlFor="su-gender">Gender</Label>
          <Select id="su-gender" required value={gender} placeholder="Select gender"
            onChange={value => setGender(value as Gender)} className="mb-4 h-[52px] px-4 text-base"
            options={[
              { value: 'female', label: 'Female' },
              { value: 'male', label: 'Male' },
              { value: 'non_binary', label: 'Non-binary' },
            ]}
          />

          <Label htmlFor="su-password">Password (at least 8 characters)</Label>
          <Input
            id="su-password" autoComplete="new-password"
            type="password"
            required
            minLength={8}
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mb-4"
          />

          <fieldset className="mb-4 text-sm leading-relaxed">
            <legend className="sr-only">Required confirmations</legend>
            <label className="flex min-h-11 gap-3 items-start py-2">
              <input className="mt-0.5 size-5 shrink-0" type="checkbox" required checked={adult}
                onChange={e => confirmAge(e.target.checked)} />
              I confirm that I am at least 18 years old.
            </label>
            <div className="flex gap-3 items-start py-2">
              <input id="accept-policies" className="mt-0.5 size-5 shrink-0" type="checkbox" required
                checked={accepted} onChange={e => accept(e.target.checked)} />
              <label htmlFor="accept-policies">
                I agree to Cohab’s <a className="text-cohab-primary underline" href={(android ? site : '') + '/terms'} target="_blank" rel="noopener noreferrer">Terms of Service</a> and acknowledge that I have read the <a className="text-cohab-primary underline" href={(android ? site : '') + '/privacy'} target="_blank" rel="noopener noreferrer">Privacy Policy</a>.
              </label>
            </div>
          </fieldset>
          {error && <p role="alert" className="text-sm text-cohab-accent mb-2">{error}</p>}

          <Button type="submit" disabled={busy} className="w-full">
            {busy ? 'Sending code…' : 'Send verification code'}
          </Button>
          <div className="flex-1 min-h-4 cohab-desktop:hidden" />
          <p className="text-sm text-cohab-muted-mobile text-center pt-3 cohab-desktop:hidden">
            Already have an account?{' '}
            <button
              type="button"
              onClick={onSwitchToLogin}
              className="text-cohab-primary font-semibold bg-transparent border-none p-0 cursor-pointer"
            >
              Log in
            </button>
          </p>
          <p className="hidden cohab-desktop:block text-[13px] text-cohab-subtle text-center pt-4">
            Already have an account?{' '}
            <button
              type="button"
              onClick={onSwitchToLogin}
              className="text-cohab-primary font-semibold bg-transparent border-none p-0 cursor-pointer"
            >
              Log in
            </button>
          </p>
        </form>
        </StepTransition>
      </AuthShell>
    )
  }

  if (step === 'otp') {
    return (
      <AuthShell>
        <StepTransition step="otp">
        <button
          type="button"
          onClick={() => setStep('form')}
          className="cohab-desktop:hidden w-11 h-11 -ml-2 mb-1 flex items-center justify-center text-cohab-ink text-[22px] cursor-pointer bg-transparent border-none"
        >
          ←
        </button>
        <Button
          type="button"
          variant="ghost"
          onClick={() => setStep('form')}
          className="hidden cohab-desktop:inline-flex mb-[18px] self-start px-0"
        >
          ← Back
        </Button>

        <form onSubmit={submitOtp} className="flex flex-1 flex-col">
          <h2 className="poster text-[44px] cohab-desktop:text-[52px] mb-3">
            <span className="cohab-desktop:hidden">Enter the code</span>
            <span className="hidden cohab-desktop:inline">Enter the six-digit code</span>
          </h2>
          <p className="text-[15px] cohab-desktop:text-[13px] leading-[1.5] cohab-desktop:leading-[1.45] text-cohab-muted mb-[26px] cohab-desktop:mb-[22px]">
            <span className="cohab-desktop:hidden">We sent a six-digit code to </span>
            <span className="hidden cohab-desktop:inline">Sent to </span>
            <strong className="text-cohab-ink font-semibold">{email}</strong>. It expires in 10
            minutes.
          </p>

          <div className="grid grid-cols-6 gap-[9px] mb-[22px]">
            {Array.from({ length: 6 }).map((_, i) => {
              const ch = otp[i]
              const isCaret = i === otp.length && otp.length < 6
              return (
                <div
                  key={i}
                  className={
                    'h-[58px] rounded-[14px] flex items-center justify-center text-[22px] font-semibold text-cohab-ink ' +
                    (ch
                      ? 'border border-cohab-primary bg-cohab-card'
                      : isCaret
                        ? 'border-[1.5px] border-cohab-primary bg-cohab-card'
                        : 'border border-cohab-border')
                  }
                >
                  {ch ?? (isCaret && <span className="w-[1.5px] h-6 bg-cohab-fill" />)}
                </div>
              )
            })}
          </div>

          <Label htmlFor="su-otp">Code</Label>
          <Input
            id="su-otp"
            required
            inputMode="numeric"
            placeholder="Type the code"
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
            className="mb-2 tracking-[0.3em] text-center"
          />

          <p className="text-sm text-cohab-muted-mobile mt-2 mb-[26px] cohab-desktop:mb-2">
            Didn't get it?{' '}
            <button
              type="button"
              onClick={resendOtp}
              disabled={busy}
              className="text-cohab-primary font-semibold bg-transparent border-none p-0 cursor-pointer disabled:opacity-50"
            >
              Resend code
            </button>
          </p>

          {notice && <p className="text-sm text-cohab-primary mb-2">{notice}</p>}
          {error && <p className="text-sm text-cohab-accent mb-2">{error}</p>}

          <Button type="submit" disabled={busy} className="w-full">
            {busy ? 'Verifying…' : 'Verify and continue'}
          </Button>

          <div className="hidden cohab-desktop:block mt-[26px] pt-[18px] border-t border-cohab-border-soft">
            <p className="text-[13px] font-semibold text-cohab-ink mb-[5px]">Why we verify</p>
            <p className="text-[13px] leading-[1.5] text-cohab-muted">
              Only verified students appear in anyone's matches. Your phone number is not part of
              verification and is never shown to other members until you both share it.
            </p>
          </div>

          <div className="flex-1 min-h-4" />
          <p className="text-[13px] leading-[1.5] text-cohab-subtle text-center">
            Wrong address?{' '}
            <button
              type="button"
              onClick={() => setStep('form')}
              className="text-cohab-primary font-semibold bg-transparent border-none p-0 cursor-pointer"
            >
              Change email
            </button>
          </p>
        </form>
        </StepTransition>
      </AuthShell>
    )
  }

  // step === 'avatar'
  return (
    <AuthShell>
      <StepTransition step="avatar">
      <div className="flex flex-1 flex-col">
        <h2 className="poster text-[44px] cohab-desktop:text-[52px] mb-3">
          Add a profile photo
        </h2>
        <p className="text-[15px] cohab-desktop:text-[13px] leading-[1.5] cohab-desktop:leading-[1.45] text-cohab-muted mb-7">
          Optional — you can add or change this later.
        </p>
        <PhotoUpload
          kind="avatar"
          placeholder="Profile"
          value={user?.avatar_url}
          onUploading={setUploading}
          onChange={url => { if (user) setSession({ ...user, avatar_url: url }) }}
          aspect="aspect-square"
          className="w-32 mx-auto mb-8"
        />
        <div className="flex-1 cohab-desktop:hidden" />
        <Button type="button" disabled={uploading} onClick={() => onDone(seekerType!)} className="w-full">
          {uploading ? 'Uploading…' : user?.avatar_url ? 'Continue' : 'Skip for now'}
        </Button>
      </div>
      </StepTransition>
    </AuthShell>
  )
}
