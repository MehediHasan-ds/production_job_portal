import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Alert, Badge, Button, Card, Container, Form, Spinner } from 'react-bootstrap'
import { api } from '../../api'
import { errorText } from '../../errorText'
import type { JobAdminOut } from '../../types'
import JobFormFields, {
  EMPTY_JOB_FORM,
  fromJobSections,
  toJobPayload,
  type JobFormValues,
} from '../../components/JobFormFields'

export default function RecruiterJobs() {
  const [jobs, setJobs] = useState<JobAdminOut[]>([])
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [showCreate, setShowCreate] = useState(false)
  const [createForm, setCreateForm] = useState<JobFormValues>(EMPTY_JOB_FORM)
  const [creating, setCreating] = useState(false)

  const [editingId, setEditingId] = useState<string | null>(null)
  const [editForm, setEditForm] = useState<JobFormValues>(EMPTY_JOB_FORM)
  const [savingEdit, setSavingEdit] = useState(false)

  const load = useCallback(async (cursor?: string) => {
    try {
      const page = await api.recruiterJobs(cursor)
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

  function replaceJob(updated: JobAdminOut) {
    setJobs((prev) =>
      prev.map((job) => (job.public_id === updated.public_id ? updated : job)),
    )
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setCreating(true)
    try {
      const created = await api.createJob(toJobPayload(createForm))
      setJobs((prev) => [created, ...prev])
      setCreateForm(EMPTY_JOB_FORM)
      setShowCreate(false)
    } catch (err) {
      setError(errorText(err))
    } finally {
      setCreating(false)
    }
  }

  function startEdit(job: JobAdminOut) {
    setEditingId(job.public_id)
    setEditForm(fromJobSections(job))
  }

  async function handleEditSave(e: React.FormEvent) {
    e.preventDefault()
    if (editingId === null) return
    setError(null)
    setSavingEdit(true)
    try {
      const updated = await api.updateJob(editingId, toJobPayload(editForm))
      replaceJob(updated)
      setEditingId(null)
    } catch (err) {
      setError(errorText(err))
    } finally {
      setSavingEdit(false)
    }
  }

  async function toggleStatus(job: JobAdminOut) {
    setError(null)
    try {
      const updated = await api.updateJob(job.public_id, {
        status: job.status === 'open' ? 'closed' : 'open',
      })
      replaceJob(updated)
    } catch (err) {
      setError(errorText(err))
    }
  }

  return (
    <Container className="py-4 py-lg-5 fade-in">
      <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-4">
        <h1 className="h3 fw-bold mb-0">My Jobs</h1>
        <Button
          variant={showCreate ? 'outline-secondary' : 'primary'}
          onClick={() => setShowCreate((v) => !v)}
        >
          {showCreate ? 'Cancel' : 'Post a new job'}
        </Button>
      </div>
      {error && (
        <Alert variant="danger" className="py-2">
          {error}
        </Alert>
      )}

      {showCreate && (
        <Card className="mb-4 shadow-sm fade-in">
          <Card.Body className="p-4">
            <Form onSubmit={handleCreate}>
              <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-3">
                <h2 className="h5 fw-semibold mb-0">Post a new job</h2>
                <Button type="submit" variant="success" disabled={creating}>
                  {creating ? <Spinner animation="border" size="sm" /> : 'Create job'}
                </Button>
              </div>
              <JobFormFields prefix="create" value={createForm} onChange={setCreateForm} />
            </Form>
          </Card.Body>
        </Card>
      )}

      {loading ? (
        <p className="text-secondary">
          <Spinner animation="border" size="sm" /> Loading jobs...
        </p>
      ) : jobs.length === 0 ? (
        <p className="text-secondary">You have not posted any jobs yet.</p>
      ) : (
        jobs.map((job) => (
          <Card key={job.public_id} className="mb-3">
            <Card.Body className="p-4">
              <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-1">
                <h2 className="h5 fw-semibold mb-0">{job.title}</h2>
                <span className="ms-auto">
                  <Badge bg={job.status === 'open' ? 'success' : 'secondary'} className="text-capitalize">
                    {job.status}
                  </Badge>
                </span>
              </div>
              <div className="text-secondary small mb-3">
                {job.location ?? 'Remote'}
                {job.salary_range ? ` \u00b7 ${job.salary_range}` : ''}
              </div>
              {editingId === job.public_id ? (
                <Form onSubmit={handleEditSave}>
                  <div className="d-flex justify-content-end gap-2 mb-3">
                    <Button type="submit" variant="primary" disabled={savingEdit}>
                      {savingEdit ? <Spinner animation="border" size="sm" /> : 'Save changes'}
                    </Button>
                    <Button type="button" variant="outline-secondary" onClick={() => setEditingId(null)}>
                      Cancel
                    </Button>
                  </div>
                  <JobFormFields prefix="edit" value={editForm} onChange={setEditForm} />
                </Form>
              ) : (
                <>
                  <p className="job-desc mb-3">{job.description}</p>
                  <div className="d-flex flex-wrap gap-2">
                    <Link
                      to={`/recruiter/applications?job=${job.public_id}`}
                      className="btn btn-warning btn-sm"
                    >
                      Review applications
                    </Link>
                    <Button variant="warning" size="sm" onClick={() => startEdit(job)}>
                      Edit
                    </Button>
                    <Button
                      variant={job.status === 'open' ? 'secondary' : 'success'}
                      size="sm"
                      onClick={() => toggleStatus(job)}
                    >
                      {job.status === 'open' ? 'Close job' : 'Reopen job'}
                    </Button>
                  </div>
                </>
              )}
            </Card.Body>
          </Card>
        ))
      )}

      {nextCursor && (
        <div className="text-center mt-4">
          <Button
            variant="outline-primary"
            disabled={loadingMore}
            onClick={() => {
              setLoadingMore(true)
              void load(nextCursor)
            }}
          >
            {loadingMore ? <Spinner animation="border" size="sm" /> : 'Load more'}
          </Button>
        </div>
      )}
    </Container>
  )
}
