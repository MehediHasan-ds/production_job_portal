import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Alert, Button, Form, Spinner } from 'react-bootstrap'
import { api } from '../../api'
import { useAuth } from '../../auth'
import { errorText } from '../../errorText'
import LoginCard from '../../components/LoginCard'

export default function RecruiterLogin() {
  const navigate = useNavigate()
  const location = useLocation()
  const { recruiter, refreshRecruiter } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const from = (location.state as { from?: string } | null)?.from ?? '/recruiter/jobs'

  if (recruiter) {
    return <Navigate to="/recruiter/jobs" replace />
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      await api.login(email.trim().toLowerCase(), password)
      await refreshRecruiter()
      navigate(from, { replace: true })
    } catch (err) {
      setError(errorText(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <LoginCard
      title="Recruiter Login"
      hint="Recruiter accounts are provisioned by the platform; this portal is for job lifecycle management and the application review board."
    >
      {error && (
        <Alert variant="danger" className="py-2">
          {error}
        </Alert>
      )}
      <Form onSubmit={handleSubmit}>
        <Form.Group className="mb-3" controlId="recruiter-email">
          <Form.Label>Email</Form.Label>
          <Form.Control
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
          />
        </Form.Group>
        <Form.Group className="mb-4" controlId="recruiter-password">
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
    </LoginCard>
  )
}
