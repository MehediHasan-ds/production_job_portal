import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation, useParams } from 'react-router-dom'
import { Container, Spinner } from 'react-bootstrap'
import { AuthProvider, useAuth } from './auth'
import AppHeader from './components/AppHeader'
import RecruiterHeader from './components/RecruiterHeader'
import JobsBrowse from './pages/candidate/JobsBrowse'
import JobDetail from './pages/candidate/JobDetail'
import StatusLookup from './pages/candidate/StatusLookup'
import CandidateLogin from './pages/candidate/CandidateLogin'
import CandidateDashboard from './pages/candidate/CandidateDashboard'
import RecruiterLogin from './pages/recruiter/RecruiterLogin'
import RecruiterJobs from './pages/recruiter/RecruiterJobs'
import ReviewBoard from './pages/recruiter/ReviewBoard'

function Checking() {
  return (
    <Container className="py-5">
      <p className="text-secondary">
        <Spinner animation="border" size="sm" /> Checking session...
      </p>
    </Container>
  )
}

function RequireCandidate({ children }: { children: React.ReactNode }) {
  const { candidate, ready } = useAuth()
  const location = useLocation()
  if (!ready) return <Checking />
  if (!candidate) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }
  return <>{children}</>
}

function RequireRecruiter({ children }: { children: React.ReactNode }) {
  const { recruiter, ready } = useAuth()
  const location = useLocation()
  if (!ready) return <Checking />
  if (!recruiter) {
    return (
      <Navigate to="/recruiter/login" replace state={{ from: location.pathname }} />
    )
  }
  return <>{children}</>
}

function PublicLayout() {
  return (
    <>
      <AppHeader />
      <Outlet />
    </>
  )
}

function RecruiterLayout() {
  return (
    <>
      <RecruiterHeader />
      <Outlet />
    </>
  )
}

function RedirectToApplications() {
  const { id } = useParams<{ id: string }>()
  return <Navigate to={`/recruiter/applications?job=${id}`} replace />
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<PublicLayout />}>
            <Route path="/" element={<JobsBrowse />} />
            <Route path="/jobs/:id" element={<JobDetail />} />
            <Route path="/status" element={<StatusLookup />} />
            <Route path="/login" element={<CandidateLogin />} />
            <Route
              path="/dashboard"
              element={
                <RequireCandidate>
                  <CandidateDashboard />
                </RequireCandidate>
              }
            />
          </Route>
          <Route element={<RecruiterLayout />}>
            <Route path="/recruiter/login" element={<RecruiterLogin />} />
            <Route path="/recruiter" element={<Navigate to="/recruiter/jobs" replace />} />
            <Route
              path="/recruiter/jobs"
              element={
                <RequireRecruiter>
                  <RecruiterJobs />
                </RequireRecruiter>
              }
            />
            <Route
              path="/recruiter/applications"
              element={
                <RequireRecruiter>
                  <ReviewBoard />
                </RequireRecruiter>
              }
            />
            <Route
              path="/recruiter/jobs/:id"
              element={<RedirectToApplications />}
            />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
