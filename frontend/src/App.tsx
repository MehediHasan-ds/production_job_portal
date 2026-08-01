import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider, useAuth } from './auth'
import AppHeader from './components/AppHeader'
import Spinner from './components/Spinner'
import JobsBrowse from './pages/candidate/JobsBrowse'
import JobDetail from './pages/candidate/JobDetail'
import StatusLookup from './pages/candidate/StatusLookup'
import CandidateLogin from './pages/candidate/CandidateLogin'
import CandidateDashboard from './pages/candidate/CandidateDashboard'

function RequireCandidate({ children }: { children: React.ReactNode }) {
  const { candidate, ready } = useAuth()
  const location = useLocation()
  if (!ready) {
    return (
      <div className="container section">
        <p>
          <Spinner /> Checking session...
        </p>
      </div>
    )
  }
  if (!candidate) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }
  return <>{children}</>
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppHeader />
        <Routes>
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
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
