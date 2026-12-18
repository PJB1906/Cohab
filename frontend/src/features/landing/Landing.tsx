import { project } from './publicInfo'
import { PublicLinks } from './PublicLinks'
import { SitePhoto } from '@/components/SitePhoto'
import { Link } from 'react-router-dom'
import { ArrowDown, MessageCircle, ShieldCheck, Smartphone } from 'lucide-react'
import { android } from '@/android'
import { ButtonArrow } from '@/components/ui/button'
import { Chemistry, type ChemistryRow } from '@/components/Chemistry'
import { Logo } from '@/components/Logo'
import { Roofline } from '@/components/Roofline'
import { cn } from '@/lib/utils'

const DEMO: ChemistryRow[] = [
  { key: 'clean', label: 'Tidiness', you: 0.95, them: 0.92 },
  { key: 'sleep', label: 'Sleep', you: 0.88, them: 0.84 },
  { key: 'guests', label: 'Guests', you: 1.0, them: 0.62 },
  { key: 'pay', label: 'Rent on time', you: 0.95, them: 1.0 },
  { key: 'noise', label: 'Noise', you: 0.6, them: 0.85 },
  { key: 'comms', label: 'When things bug you', you: 0.45, them: 0.45 },
]

const STEPS = [
  {
    n: '01',
    title: 'Verify your student email',
    body: 'Enter the code sent to your campus email. Only verified students appear in matches.',
    img: '/photos/students-hall.webp',
    alt: 'Students talking in a lecture hall',
  },
  {
    n: '02',
    title: 'Share your routine',
    body: 'Answer 12 questions about sleep, chores, guests and rent. Choose which habits matter most to you.',
    img: '/photos/kitchen-prep.webp',
    alt: 'Someone chopping vegetables in a home kitchen',
  },
  {
    n: '03',
    title: 'Match and chat',
    body: 'See where your routines align. If you both show interest, open Chats to talk before sharing a number.',
    img: '/photos/flatmates-talking.webp',
    alt: 'Two flatmates talking on a sofa',
  },
]

function HeroStack() {
  return (
    <div aria-hidden className="home-photos relative w-full mx-auto max-w-[600px] aspect-[1.12]">
      <SitePhoto sizes="(min-width: 1024px) 42vw, min(82vw, 510px)"
        {...{ fetchpriority: 'high' }}
        src="/photos/friends-couch.webp"
        alt=""
        className="absolute right-0 top-0 w-[85%] h-[68%] object-cover rounded-[24px] border-4 border-white shadow-[var(--shadow-lift)]"
      />
      <SitePhoto sizes="(min-width: 1024px) 32vw, min(60vw, 390px)"
        src="/photos/cooking-together.webp"
        alt=""
        className="absolute left-0 bottom-0 w-[65%] h-[48%] object-cover rounded-[22px] border-4 border-white shadow-[var(--shadow-lift)] -rotate-2"
      />
      <SitePhoto sizes="(min-width: 1024px) 14vw, min(28vw, 174px)"
        src="/photos/room-plants.webp"
        alt=""
        className="absolute right-[2%] bottom-0 w-[29%] h-[30%] object-cover rounded-[18px] border-4 border-white shadow-[var(--shadow-lift)] rotate-3"
      />
      <div className="absolute left-0 top-[10%] bg-cohab-dark-bg text-white -rotate-3 rounded-2xl px-3.5 py-3 sm:px-5 sm:py-4 shadow-xl">
        <span className="label text-[9px] sm:text-[10px] text-white/80 block">Compatibility</span>
        <span className="poster-num text-[42px] sm:text-[64px] text-cohab-sun block mt-1">92%</span>
      </div>
      <div className="absolute right-[6%] top-[54%] flex flex-col gap-1.5 text-[12px] sm:text-sm font-semibold text-cohab-on-sun">
        <span className="self-start rounded-2xl rounded-bl-sm bg-white px-3.5 py-2.5 shadow-lg">You’re up before 7?</span>
        <span className="ml-7 rounded-2xl rounded-br-sm bg-cohab-sun px-3.5 py-2.5 shadow-lg">6:30. Coffee’s on me!</span>
      </div>
    </div>
  )
}

export function Landing({ signedIn }: { signedIn: boolean | undefined }) {
  const pending = signedIn === undefined ? { visibility: 'hidden' as const } : undefined
  const destination = signedIn ? '/matches' : '/login?mode=signup'
  const action = signedIn ? 'Browse matches' : 'Find my roommate'
  return (
    <div className="min-h-screen bg-cohab-bg text-cohab-ink">
      <header className="max-w-[1400px] mx-auto px-3 sm:px-8 lg:px-10 min-h-16 sm:min-h-20 flex flex-wrap items-center gap-2 sm:gap-6">
        <Logo className="max-[420px]:[&>span:last-child]:hidden" />
        <nav className="hidden xl:flex items-center gap-7 ml-6 text-sm font-semibold text-cohab-muted">
          <a href="#how" className="hover:text-cohab-primary">How it works</a>
          <a href="#safety" className="hover:text-cohab-primary">Safety</a>
          <Link to="/study" className="hover:text-cohab-primary">Research study</Link>
          {!android && <Link to="/download" className="hover:text-cohab-primary">Android app</Link>}
        </nav>
        <div className="flex-1" />
        {!signedIn && (
          <Link style={pending} to="/login" className="inline-flex items-center h-11 text-sm font-bold underline-offset-4 hover:underline whitespace-nowrap">
            Log in
          </Link>
        )}
        <Link style={pending} to={destination} className="cohab-press h-11 px-4 sm:px-6 rounded-full btn-ink text-sm font-bold inline-flex items-center whitespace-nowrap">
          {signedIn ? 'My matches' : 'Join free'}
        </Link>
      </header>

      <section className="max-w-[1400px] mx-auto px-5 sm:px-8 lg:px-10 pt-7 pb-12 lg:py-[clamp(3rem,7vh,6rem)] grid lg:grid-cols-[1.06fr_1fr] gap-9 lg:gap-12 items-center">
        <div className="home-intro">
          <span className="inline-flex items-center gap-2 text-sm font-semibold text-cohab-muted">
            <ShieldCheck aria-hidden className="size-5 text-cohab-primary" /> For students aged 18+
          </span>
          <h1 className="poster text-[clamp(48px,14.7vw,88px)] lg:text-[clamp(74px,7.9vw,112px)] leading-[0.92] mt-4">
            Find the one<br />you can<br />live with<span className="text-cohab-primary">.</span>
          </h1>
          <p className="text-[17px] lg:text-[19px] leading-[1.5] text-cohab-muted mt-5 max-w-[40ch]">
            Cohab helps university students find compatible roommates and rooms that fit their budget and daily routine. Compare sleep schedules, chores and guest habits before you sign a lease.
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-6">
            <Link style={pending} to={destination} className="cohab-press h-14 pl-6 pr-5 rounded-full btn-ink text-base font-bold inline-flex items-center gap-4">
              {action} <ButtonArrow />
            </Link>
            <a href="#how" className="inline-flex items-center gap-2 font-semibold text-sm h-11 hover:text-cohab-primary">
              How it works <ArrowDown className="size-4" aria-hidden />
            </a>
          </div>
          <p className="flex gap-2 mt-4 text-sm text-cohab-muted items-center">
            <MessageCircle className="size-4 shrink-0" aria-hidden /> Chat opens when you both show interest.
          </p>
          {!android && <Link to="/download" className="inline-flex gap-2 items-center min-h-11 text-sm font-bold text-cohab-primary lg:hidden">
            <Smartphone size={16} aria-hidden /> Get Cohab for Android
          </Link>}
        </div>
        <HeroStack />
      </section>

      <section id="how" className="border-t border-cohab-border bg-cohab-card">
        <div className="max-w-[1400px] mx-auto px-5 sm:px-8 lg:px-10 py-12 lg:py-16">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <h2 className="poster text-[clamp(40px,5vw,68px)]">How it works</h2>
            <Link to="/study" className="text-sm font-bold text-cohab-primary hover:underline">Help with the research →</Link>
          </div>
          <ol className="mt-8 grid sm:grid-cols-3 gap-8 sm:gap-5 lg:gap-8">
            {STEPS.map(s => (
              <li key={s.n}>
                <div className="relative">
                  <SitePhoto sizes="(min-width: 640px) 30vw, 90vw" src={s.img} alt={s.alt} className="w-full aspect-[1.85] object-cover rounded-[20px]" loading="lazy" />
                  <span className="absolute top-3 left-3 bg-cohab-sun text-cohab-on-sun rounded-full size-10 grid place-items-center font-extrabold">{s.n}</span>
                </div>
                <h3 className="text-xl font-bold mt-4">{s.title}</h3>
                <p className="text-[15px] leading-relaxed text-cohab-muted mt-1.5 max-w-[46ch]">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* The proof: chemistry chart */}
      <section className="bg-cohab-dark-bg text-white">
        <div className="max-w-[1400px] mx-auto px-5 cohab-desktop:px-10 py-16 cohab-desktop:py-24 grid cohab-desktop:grid-cols-[1fr_1.1fr] gap-12 items-center">
          <div>
            <span className="label text-cohab-sun">Every match, explained</span>
            <h2 className="poster text-white text-[clamp(42px,5.4vw,72px)] mt-4">See how you fit.</h2>
            <p className="text-[17px] leading-[1.55] text-white/75 mt-6 max-w-[42ch]">
              Each habit is scored twice: how they suit you, and how you suit them. A match that only works for one of
              you sinks, because the lower side counts more. And every card tells you the one thing you’ll need to talk
              about.
            </p>
          </div>
          <div className="bg-[#161616] rounded-[22px] p-6 cohab-desktop:p-8 border border-white/10">
            <div className="flex items-end justify-between mb-6">
              <div>
                <span className="label text-white/50 text-[10px]">Example</span>
                <p className="poster text-white text-[40px] mt-1">You × Asha</p>
              </div>
              <span className="poster-num text-[64px] text-cohab-sun">86</span>
            </div>
            <Chemistry rows={DEMO} dark />
            <p className="mt-5 text-[14px] text-white/80 border-t border-white/10 pt-4">
              <span className="text-[#ff6a43] font-semibold">Worth talking about:</span> you say things straight away;
              Asha would rather let it go.
            </p>
          </div>
        </div>
      </section>

      {/* ML: learns your taste */}
      <section className="max-w-[1400px] mx-auto px-5 cohab-desktop:px-10 py-16 cohab-desktop:py-24 grid cohab-desktop:grid-cols-[1fr_1fr] gap-12 items-center">
        <div className="order-2 cohab-desktop:order-1 relative">
          <SitePhoto sizes="(min-width: 1024px) 45vw, 90vw"
            src="/photos/students-table.webp"
            alt="A group of students working together around a laptop"
            className="w-full h-[420px] object-cover rounded-[22px] border-[5px] border-white shadow-[var(--shadow-lift)]"
            loading="lazy"
          />
          <div className="absolute -bottom-5 right-5 cohab-desktop:-right-6 surface rounded-[18px] px-5 py-4 max-w-[300px] shadow-[0_14px_40px_-16px_rgba(0,0,0,.45)]">
            <span className="label text-[10px] text-cohab-subtle">Learned from your choices</span>
            <p className="text-[14.5px] font-semibold leading-[1.35] mt-1.5">
              “You keep choosing people who fit you on tidiness, more than your answers said.”
            </p>
          </div>
        </div>
        <div className="order-1 cohab-desktop:order-2">
          <span className="label text-cohab-subtle">It learns</span>
          <h2 className="poster text-[clamp(42px,5.4vw,72px)] mt-4">A shortlist that learns.</h2>
          <p className="text-[17px] leading-[1.55] text-cohab-muted mt-6 max-w-[44ch]">
            What you say matters and what you pick matters. Every interest and every pass teaches your list a little
            more, starting from your own answers and moving only as far as your choices justify. You can see exactly
            what it learned, and switch it off.
          </p>
          <div className="mt-8 flex items-baseline gap-2 sm:gap-4">
            <span className="poster-num text-[64px] sm:text-[88px]">
              53<span className="text-[28px] sm:text-[44px]">%</span>
            </span>
            <span className="poster text-[40px]">→</span>
            <span className="poster-num text-[64px] sm:text-[88px] sun px-2 rounded-[10px]">
              67<span className="text-[28px] sm:text-[44px]">%</span>
            </span>
          </div>
          <p className="text-[13px] text-cohab-subtle mt-2 max-w-[46ch]">
            Share of each person’s true top ten that their list shows, before learning and after about 45 decisions.
            Simulation with 150 synthetic members, not yet measured on real people.
          </p>
        </div>
      </section>

      <section id="safety" className="bg-cohab-dark-bg text-white">
        <div className="max-w-[1400px] mx-auto px-5 cohab-desktop:px-10 py-16 cohab-desktop:py-24">
          <h2 className="poster text-white text-[clamp(42px,5.4vw,72px)] max-w-[16ch]">Your number stays yours.</h2>
          <div className="grid cohab-desktop:grid-cols-3 gap-px bg-white/15 mt-12 rounded-[22px] overflow-hidden">
            {[
              ['Verified only', 'Nobody sees you until their student email is confirmed. Nobody unverified appears in your list.'],
              ['Two yeses', 'Phone numbers are released only after you both agree, separately. Chat warns you if you type contact details.'],
              ['One tap out', 'Report or block from any match or chat. Safety checks can restrict accounts while moderators review reports.'],
            ].map(([t, b]) => (
              <div key={t} className="bg-cohab-dark-bg p-7 cohab-desktop:p-9">
                <span className="inline-block w-4 h-4 rounded-[4px] bg-cohab-sun mb-6" />
                <h3 className="poster text-white text-[36px]">{t}</h3>
                <p className="text-[15.5px] leading-[1.55] text-white/70 mt-3">{b}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Rooms strip + final CTA */}
      <section className="py-16 cohab-desktop:py-24 overflow-hidden">
        <div className="flex gap-4 px-5 cohab-desktop:px-10 pb-8 overflow-x-auto snap-x [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {['living-bright', 'bedroom-lights', 'balcony-plants', 'living-balcony', 'bedroom-warm', 'room-sunlight'].map((n, i) => (
            <SitePhoto sizes="(min-width: 1220px) 300px, 240px"
              key={n}
              src={`/photos/${n}.webp`}
              alt=""
              loading="lazy"
              className={cn(
                'snap-start shrink-0 w-[240px] h-[300px] cohab-desktop:w-[300px] cohab-desktop:h-[380px] object-cover rounded-[22px] border-[5px] border-white shadow-[var(--shadow-lift)]',
                i % 2 ? 'translate-y-6' : '',
              )}
            />
          ))}
        </div>
        <div className="max-w-[1400px] mx-auto px-5 cohab-desktop:px-10 mt-20 text-center">
          <h2 className="poster text-[clamp(44px,6vw,88px)]">
            Ready to find a roommate?
          </h2>
          <Link
            style={pending} to={destination}
            className="cohab-press mt-10 h-16 pl-6 pr-4 rounded-full btn-ink text-[18px] font-bold inline-flex items-center gap-5"
          >
            {action} <ButtonArrow />
          </Link>
        </div>
      </section>

      <section className="max-w-[1100px] mx-auto px-5 pb-8 grid md:grid-cols-2 gap-7 text-base leading-relaxed">
        <div>
          <h2 className="poster text-4xl mb-3">Your student email is enough.</h2>
          <p>Use your institutional email and a Cohab password. We email codes to verify your address and help you reset your password. No Google sign-in or inbox access is needed.</p>
          <a href="/privacy#gmail" className="inline-block py-3 text-cohab-primary font-bold underline">How Gmail can deliver codes</a>
        </div>
        <div>
          <h2 className="poster text-4xl mb-3">Built by students.</h2>
          <p>{project} The Cohab Project Team runs this independent pilot.</p>
        </div>
      </section>
      <Roofline seed={3} className="block w-full h-[120px] cohab-desktop:h-[170px] -mb-px" />
      <footer className="border-t border-cohab-border">
        <div className="max-w-[1400px] mx-auto px-5 cohab-desktop:px-10 py-8 flex flex-wrap gap-x-6 gap-y-2 items-center text-[13px] text-cohab-subtle">
          <Logo pilot={false} />
          <span>Operated by the Cohab Project Team</span>
          <span>Cohab never handles rent, deposits or payments.</span>
          <div className="flex-1" />
          <Link to="/study" className="font-semibold text-cohab-ink hover:underline">
            Research study
          </Link>
          <Link to="/credits" className="font-semibold text-cohab-ink hover:underline">
            Photo credits
          </Link>
        </div>
        <PublicLinks />
      </footer>
    </div>
  )
}
