import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '../auth'

export default function AppHeader() {
  const { candidate, clearSession } = useAuth()

  return (
    <header className="app-header">
      <div className="container">
        <Link to="/" className="brand">
          Job<span className="brand-accent">Portal</span>
        </Link>
        <nav className="nav-links">
          <NavLink to="/">Jobs</NavLink>
          <NavLink to="/status">My Status</NavLink>
          {candidate ? (
            <>
              <NavLink to="/dashboard">Dashboard</NavLink>
              <button className="button" onClick={() => clearSession()}>
                Logout
              </button>
            </>
          ) : (
            <>
              <NavLink to="/login">Candidate Login</NavLink>
              <Link className="button button-primary" to="/recruiter/login">
                Recruiter Portal
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  )
}
