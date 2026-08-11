import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Alert, Button, Card, Container, Spinner } from 'react-bootstrap'
import { api } from '../../api'
import { useAuth } from '../../auth'
import { errorText } from '../../errorText'
import type { ApplicationStatusOut } from '../../types'
import StatusBadge from '../../components/StatusBadge'
import { formatDateTime } from '../../format'

export default function CandidateDashboard() {
  const { candidate } = useAuth()
  const [items, setItems] = useState<ApplicationStatusOut[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)

  const load = useCallback(async () => {
    setRefreshing(true)
    try {
      setItems(await api.myApplications())
      setError(null)
    } catch (e: unknown) {
      setError(errorText(e))
    } finally {
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    api
      .myApplications()
      .then((result) => {
        if (!cancelled) setItems(result)
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(errorText(e))
      })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <Container className="py-4 py-lg-5 fade-in">
      <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-4">
        <div>
          <h1 className="h3 fw-bold mb-1">My Dashboard</h1>
          <p className="text-secondary small mb-0">Signed in as {candidate?.email}.</p>
        </div>
        <Button variant="outline-primary" disabled={refreshing} onClick={() => void load()}>
          {refreshing ? <Spinner animation="border" size="sm" /> : 'Refresh status'}
        </Button>
      </div>
      {error && (
        <Alert variant="danger" className="py-2">
          {error}
        </Alert>
      )}
      {!items && !error ? (
        <p className="text-secondary">
          <Spinner animation="border" size="sm" /> Loading applications...
        </p>
      ) : items && items.length === 0 ? (
        <p className="text-secondary">You have not applied to any positions yet.</p>
      ) : (
        items?.map((item) => (
          <Card key={item.job_public_id} className="mb-3">
            <Card.Body className="p-4 d-flex align-items-center justify-content-between flex-wrap gap-2">
              <div>
                <Link to={`/jobs/${item.job_public_id}`} className="text-decoration-none">
                  <strong>{item.job_title}</strong>
                </Link>
                <div className="text-secondary small">
                  Updated {formatDateTime(item.updated_at)}
                </div>
              </div>
              <StatusBadge status={item.status} />
            </Card.Body>
          </Card>
        ))
      )}
    </Container>
  )
}
