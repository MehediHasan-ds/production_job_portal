import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Alert, Button, Card, Container, Spinner } from 'react-bootstrap'
import { api } from '../../api'
import { errorText } from '../../errorText'
import type { Job } from '../../types'

export default function JobsBrowse() {
  const [jobs, setJobs] = useState<Job[]>([])
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async (cursor?: string) => {
    try {
      const page = await api.listJobs(cursor)
      setJobs((prev) => (cursor ? [...prev, ...page.items] : page.items))
      setNextCursor(page.next_cursor)
      setError(null)
    } catch (e) {
      setError(errorText(e))
    } finally {
      setLoading(false)
      setLoadingMore(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <Container className="py-4 py-lg-5 fade-in">
      <h1 className="h3 fw-bold mb-4">Open Positions</h1>
      {error && (
        <Alert variant="danger" className="py-2">
          {error}
        </Alert>
      )}
      {loading ? (
        <p className="text-secondary">
          <Spinner animation="border" size="sm" /> Loading jobs...
        </p>
      ) : jobs.length === 0 ? (
        <p className="text-secondary">No open positions right now.</p>
      ) : (
        jobs.map((job) => (
          <Card
            key={job.public_id}
            as={Link}
            to={`/jobs/${job.public_id}`}
            className="job-card text-decoration-none mb-3"
          >
            <Card.Body className="p-4">
              <Card.Title className="fw-semibold h5 mb-1">{job.title}</Card.Title>
              <div className="job-meta text-secondary small mb-2">
                {job.location ?? 'Remote'}
                {job.salary_range ? ` \u00b7 ${job.salary_range}` : ''}
              </div>
              <Card.Text as="div" className="job-desc">
                {job.description}
              </Card.Text>
            </Card.Body>
          </Card>
        ))
      )}
      {nextCursor && (
        <div className="text-center mt-4">
          <Button variant="outline-primary" disabled={loadingMore} onClick={() => {
            setLoadingMore(true)
            void load(nextCursor)
          }}>
            {loadingMore ? <Spinner animation="border" size="sm" /> : 'Load more'}
          </Button>
        </div>
      )}
    </Container>
  )
}
