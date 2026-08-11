import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Alert, Button, Form, Spinner } from 'react-bootstrap'
import { api } from '../../api'
import { useAuth } from '../../auth'
import LoginCard from '../../components/LoginCard'

export default function CandidateLogin() {
  const navigate = useNavigate()
  const location = useLocation()
  const { candidate, refreshCandidate } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const from = (location.state as { from?: string } | null)?.from ?? '/dashboard'

  if (candidate) {
    return <Navigate to="/dashboard" replace />
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      await api.candidateLogin(email.trim().toLowerCase(), password)
      await refreshCandidate()
      navigate(from, { replace: true })
    } catch (err) {
      const message = err instanceof Error ? err.message : 'login failed'
      const retry = (err as { retryAfter?: number })?.retryAfter
      setError(retry ? `${message} (retry after ${retry}s)` : message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <LoginCard
      title="Candidate Login"
      hint="Log in to your applicant dashboard. Registering for an account happens automatically when you apply."
    >
      {error && (
        <Alert variant="danger" className="py-2">
          {error}
        </Alert>
      )}
      <Form onSubmit={handleSubmit}>
        <Form.Group className="mb-3" controlId="login-email">
          <Form.Label>Email</Form.Label>
          <Form.Control
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
          />
        </Form.Group>
        <Form.Group className="mb-4" controlId="login-password">
          <Form.Label>Password</Form.Label>
          <Form.Control
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        </Form.Group>
        <Button type="submit" variant="primary" className="w-100" disabled={loading}>
          {loading ? <Spinner animation="border" size="sm" /> : 'Log in'}
        </Button>
      </Form>
      <div className="text-center small mt-3">
        <Link to="/status" className="text-decoration-none">
          Check status by email instead
        </Link>
      </div>
    </LoginCard>
  )
}
