import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { OnboardingProvider } from '@/features/onboarding/OnboardingContext'
import { Landing } from '@/features/landing/Landing'
import { ProtectedRoute } from '@/components/ProtectedRoute'
import { useSession } from '@/hooks/useSession'
import { android } from '@/android'

import { pages } from '@/features/landing/publicInfo'
const Policy = lazy(() => import('@/features/landing/Policy'))
const Download = android ? null : lazy(() => import('@/features/landing/Download'))

const Campus = lazy(() => import('@/features/campus/Campus').then((m) => ({ default: m.Campus })))
const AuthPage = lazy(() => import('@/features/auth/AuthPage').then((m) => ({ default: m.AuthPage })))
const ListingForm = lazy(() =>
  import('@/features/onboarding/ListingForm').then((m) => ({ default: m.ListingForm })),
)
const RequiredQuestionnaire = lazy(() =>
  import('@/features/onboarding/RequiredQuestionnaire').then((m) => ({ default: m.RequiredQuestionnaire })),
)
const OptionalQuestionnaire = lazy(() =>
  import('@/features/onboarding/OptionalQuestionnaire').then((m) => ({ default: m.OptionalQuestionnaire })),
)
const ImportanceWeights = lazy(() =>
  import('@/features/onboarding/ImportanceWeights').then((m) => ({ default: m.ImportanceWeights })),
)
const MatchList = lazy(() => import('@/features/matches/MatchList').then((m) => ({ default: m.MatchList })))
const MatchDetail = lazy(() => import('@/features/matches/MatchDetail').then((m) => ({ default: m.MatchDetail })))
const SavedList = lazy(() => import('@/features/matches/SavedList').then((m) => ({ default: m.SavedList })))
const ChatThread = lazy(() => import('@/features/chat/ChatThread').then((m) => ({ default: m.ChatThread })))
const ChatList = lazy(() => import('@/features/chat/ChatList').then((m) => ({ default: m.ChatList })))
const ContactShare = lazy(() => import('@/features/chat/ContactShare').then((m) => ({ default: m.ContactShare })))
const ProfilePage = lazy(() => import('@/features/profile/ProfilePage').then((m) => ({ default: m.ProfilePage })))
const ModerationQueue = lazy(() =>
  import('@/features/moderation/ModerationQueue').then((m) => ({ default: m.ModerationQueue })),
)
const ReportReview = lazy(() =>
  import('@/features/moderation/ReportReview').then((m) => ({ default: m.ReportReview })),
)
const AnalyticsDashboard = lazy(() =>
  import('@/features/analytics/AnalyticsDashboard').then((m) => ({ default: m.AnalyticsDashboard })),
)
const BlockedUsers = lazy(() =>
  import('@/features/safety/BlockedUsers').then((m) => ({ default: m.BlockedUsers })),
)
const EvidencePage = lazy(() =>
  import('@/features/evidence/EvidencePage').then((m) => ({ default: m.EvidencePage })),
)
const PlaygroundPage = lazy(() =>
  import('@/features/evidence/Playground').then((m) => ({ default: m.PlaygroundPage })),
)
const StudyLanding = lazy(() => import('@/features/study/StudyLanding').then((m) => ({ default: m.StudyLanding })))
const Credits = lazy(() => import('@/features/landing/Credits').then((m) => ({ default: m.Credits })))
const LabFlow = lazy(() => import('@/features/study/LabFlow').then((m) => ({ default: m.LabFlow })))
const PairFlow = lazy(() => import('@/features/study/PairFlow').then((m) => ({ default: m.PairFlow })))

function Home() {
  const { data: user, isLoading } = useSession()
  return <Landing signedIn={isLoading ? undefined : Boolean(user)} />
}

function Onboarding({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute>
      <OnboardingProvider>{children}</OnboardingProvider>
    </ProtectedRoute>
  )
}

/** Phase 7 (docs/DECISIONS.md D-7.1): moderator auth is just an
 * `is_moderator` flag on the caller's own session — assumed already
 * resolved by the enclosing `ProtectedRoute`, so this only adds the
 * role check on top. */
function ModeratorGate({ children }: { children: React.ReactNode }) {
  const { data: user } = useSession()
  if (!user?.is_moderator) {
    return <Navigate to="/matches" replace />
  }
  return <>{children}</>
}

function Moderation({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute>
      <ModeratorGate>{children}</ModeratorGate>
    </ProtectedRoute>
  )
}

export default function App() {
  return (
    <Suspense
      fallback={
        <div role="status" className="max-w-3xl mx-auto p-6 motion-safe:animate-pulse">
          <div className="h-28 rounded-3xl bg-cohab-track mb-4" />
          <p className="text-sm">Loading…</p>
        </div>
      }
    >
      <Routes>
        {pages.map(([slug]) => <Route key={slug} path={'/' + slug} element={<Policy page={slug} />} />)}
        {Download && <Route path="/download" element={<Download />} />}
        <Route
          path="/campus"
          element={
            <ProtectedRoute>
              <Campus />
            </ProtectedRoute>
          }
        />
        <Route path="/login" element={<AuthPage />} />

        <Route
          path="/onboarding/listing"
          element={
            <Onboarding>
              <ListingForm />
            </Onboarding>
          }
        />
        <Route
          path="/onboarding/questionnaire"
          element={
            <Onboarding>
              <RequiredQuestionnaire />
            </Onboarding>
          }
        />
        <Route
          path="/onboarding/optional"
          element={
            <Onboarding>
              <OptionalQuestionnaire />
            </Onboarding>
          }
        />
        <Route
          path="/onboarding/weights"
          element={
            <Onboarding>
              <ImportanceWeights />
            </Onboarding>
          }
        />

        <Route
          path="/matches"
          element={
            <ProtectedRoute>
              <MatchList />
            </ProtectedRoute>
          }
        />
        <Route
          path="/matches/:matchId"
          element={
            <ProtectedRoute>
              <MatchDetail />
            </ProtectedRoute>
          }
        />
        <Route
          path="/matches/:matchId/chat"
          element={
            <ProtectedRoute>
              <ChatThread />
            </ProtectedRoute>
          }
        />
        <Route
          path="/matches/:matchId/contact-share"
          element={
            <ProtectedRoute>
              <ContactShare />
            </ProtectedRoute>
          }
        />

        <Route
          path="/saved"
          element={
            <ProtectedRoute>
              <SavedList />
            </ProtectedRoute>
          }
        />
        <Route
          path="/chats"
          element={
            <ProtectedRoute>
              <ChatList />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <ProfilePage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/moderation"
          element={
            <Moderation>
              <ModerationQueue />
            </Moderation>
          }
        />
        <Route
          path="/moderation/reports/:reportId"
          element={
            <Moderation>
              <ReportReview />
            </Moderation>
          }
        />

        <Route
          path="/analytics"
          element={
            <Moderation>
              <AnalyticsDashboard />
            </Moderation>
          }
        />
        <Route
          path="/evidence"
          element={
            <Moderation>
              <EvidencePage />
            </Moderation>
          }
        />
        <Route
          path="/evidence/playground"
          element={
            <Moderation>
              <PlaygroundPage />
            </Moderation>
          }
        />

        {/* v2 studies: public, anonymous, no product account (plan W2/W3). */}
        <Route path="/study" element={<StudyLanding />} />
        <Route path="/study/lab" element={<LabFlow />} />
        <Route path="/study/pair" element={<PairFlow />} />

        <Route
          path="/blocked"
          element={
            <ProtectedRoute>
              <BlockedUsers />
            </ProtectedRoute>
          }
        />

        <Route path="/" element={<Home />} />
        <Route path="/credits" element={<Credits />} />
        <Route path="*" element={<Navigate to="/matches" replace />} />
      </Routes>
    </Suspense>
  )
}
