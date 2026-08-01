import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../../api'
import { useAuth } from '../../auth'
import ErrorBox from '../../components/ErrorBox'
import Spinner from '../../components/Spinner'

export default function CandidateLogin() {
  const navigate = useNavigate()
  const { refreshCandidate } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      await api.candidateLogin(email.trim().toLowerCase(), password)
      await refreshCandidate()
      navigate('/dashboard')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'login failed'
      const retry = (err as { retryAfter?: number })?.retryAfter
      setError(retry ? `${message} (retry after ${retry}s)` : message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="container section">
      <div className="card" style={{ maxWidth: 420 }}>
        <h1>Candidate Login</h1>
        <p className="hint">
          Log in to your applicant dashboard. Registering for an account happens
          automatically when you apply.
        </p>
        <ErrorBox message={error} />
        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="login-email">Email</label>
            <input
              id="login-email"
              className="input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          </div>
          <div className="field">
            <label htmlFor="login-password">Password</label>
            <input
              id="login-password"
              className="input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </div>
          <button type="submit" className="button button-primary" disabled={loading}>
            {loading ? <Spinner /> : 'Log in'}
          </button>
        </form>
        <p className="mt-2">
          <Link to="/status">Check status by email instead</Link>
        </p>
      </div>
    </div>
  )
}
