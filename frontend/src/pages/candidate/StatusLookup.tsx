import { useState } from 'react'
import { Alert, Button, Card, Container, Form, Spinner } from 'react-bootstrap'
import { api } from '../../api'
import { errorText } from '../../errorText'
import type { ApplicationStatusOut } from '../../types'
import StatusBadge from '../../components/StatusBadge'
import { formatDateTime } from '../../format'

export default function StatusLookup() {
  const [email, setEmail] = useState('')
  const [items, setItems] = useState<ApplicationStatusOut[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [searched, setSearched] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setItems(null)
    setSearched(true)
    setLoading(true)
    try {
      const result = await api.lookupStatus(email.trim().toLowerCase())
      setItems(result)
    } catch (err) {
      setError(errorText(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <Container className="py-4 py-lg-5 fade-in">
      <div className="mx-auto" style={{ maxWidth: 640 }}>
        <h1 className="h3 fw-bold mb-2">Application Status</h1>
        <p className="text-secondary small mb-4">
          Enter the email you applied with to see the current status of every
          application. For the account dashboard, log in instead.
        </p>
        <Form onSubmit={handleSubmit} className="d-flex flex-column flex-sm-row gap-2">
          <Form.Control
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
            className="flex-grow-1"
            placeholder="you@example.com"
          />
          <Button type="submit" variant="primary" disabled={loading}>
            {loading ? <Spinner animation="border" size="sm" /> : 'Look up status'}
          </Button>
        </Form>
        {error && (
          <Alert variant="danger" className="mt-3 py-2">
            {error}
          </Alert>
        )}
        {!loading && searched && items && (
          <div className="mt-4">
            {items.length === 0 ? (
              <p className="text-secondary">No applications found for that email.</p>
            ) : (
              items.map((item) => (
                <Card key={item.job_public_id} className="mb-3">
                  <Card.Body className="p-4 d-flex align-items-center justify-content-between flex-wrap gap-2">
                    <div>
                      <strong>{item.job_title}</strong>
                      <div className="text-secondary small">
                        Updated {formatDateTime(item.updated_at)}
                      </div>
                    </div>
                    <StatusBadge status={item.status} />
                  </Card.Body>
                </Card>
              ))
            )}
          </div>
        )}
      </div>
    </Container>
  )
}
