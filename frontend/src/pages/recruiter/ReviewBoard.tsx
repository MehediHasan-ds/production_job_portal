import { Fragment, useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import DatePicker from 'react-datepicker'
import {
  Alert,
  Button,
  Card,
  Col,
  Container,
  Form,
  Nav,
  Row,
  Spinner,
  Table,
} from 'react-bootstrap'
import { api } from '../../api'
import { errorText } from '../../errorText'
import type { ApplicationStatus, JobAdminOut, ReviewItem } from '../../types'
import StatusBadge from '../../components/StatusBadge'
import { formatDateTime } from '../../format'

const STATUSES: ApplicationStatus[] = [
  'submitted',
  'reviewing',
  'interview',
  'offer',
  'rejected',
]

const PAGE_SIZE = 20

function toIsoDate(d: Date | null): string | undefined {
  if (!d) return undefined
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

interface Draft {
  status: ApplicationStatus
  notes: string
}

function Caret({ open }: { open: boolean }) {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 16 16"
      className={`board-caret${open ? ' open' : ''}`}
      aria-hidden="true"
    >
      <path d="M6 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  )
}

export default function ReviewBoard() {
  const [searchParams] = useSearchParams()
  const initialJob = searchParams.get('job') ?? ''

  const [jobs, setJobs] = useState<JobAdminOut[]>([])
  const [jobPublicId, setJobPublicId] = useState(initialJob)
  const [statusFilter, setStatusFilter] = useState<ApplicationStatus | ''>('')
  const [dateFrom, setDateFrom] = useState<Date | null>(null)
  const [dateTo, setDateTo] = useState<Date | null>(null)

  const [items, setItems] = useState<ReviewItem[]>([])
  const [prevCursor, setPrevCursor] = useState<string | null>(null)
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [savingId, setSavingId] = useState<string | null>(null)
  const [drafts, setDrafts] = useState<Record<string, Draft>>({})

  const load = useCallback(
    async (targetPage: number, cursor?: string) => {
      setLoading(true)
      setError(null)
      try {
        const result = await api.reviewApplications({
          cursor,
          limit: PAGE_SIZE,
          status: statusFilter || undefined,
          jobPublicId: jobPublicId || undefined,
          dateFrom: toIsoDate(dateFrom),
          dateTo: toIsoDate(dateTo),
        })
        setItems(result.items)
        setPrevCursor(result.prev_cursor)
        setNextCursor(result.next_cursor)
        setTotal(result.total)
        setPage(targetPage)
        setExpandedId(null)
        setDrafts(
          Object.fromEntries(
            result.items.map((item) => [
              item.public_id,
              { status: item.status, notes: item.notes ?? '' },
            ]),
          ),
        )
      } catch (e) {
        setError(errorText(e))
      } finally {
        setLoading(false)
      }
    },
    [jobPublicId, statusFilter, dateFrom, dateTo],
  )

  useEffect(() => {
    void load(1)
  }, [load])

  useEffect(() => {
    let cancelled = false
    async function fetchJobs() {
      let cursor: string | undefined
      const all: JobAdminOut[] = []
      try {
        do {
          const pageJobs = await api.recruiterJobs(cursor, 100)
          all.push(...pageJobs.items)
          cursor = pageJobs.next_cursor ?? undefined
        } while (cursor)
        if (!cancelled) setJobs(all)
      } catch (e) {
        if (!cancelled) setError(errorText(e))
      }
    }
    void fetchJobs()
    return () => {
      cancelled = true
    }
  }, [])

  function setDraft(id: string, patch: Partial<Draft>) {
    setDrafts((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }))
  }

  function toggleExpanded(id: string) {
    setExpandedId((cur) => (cur === id ? null : id))
  }

  function resetFilters() {
    setJobPublicId('')
    setStatusFilter('')
    setDateFrom(null)
    setDateTo(null)
  }

  function goPrev() {
    if (prevCursor) void load(page - 1, prevCursor)
  }

  function goNext() {
    if (nextCursor) void load(page + 1, nextCursor)
  }

  async function handleSave(item: ReviewItem) {
    const draft = drafts[item.public_id]
    if (!draft) return
    setError(null)
    setSavingId(item.public_id)
    try {
      const updated = await api.updateApplication(item.job_public_id, item.public_id, {
        status: draft.status,
        notes: draft.notes || null,
      })
      if (statusFilter && updated.status !== statusFilter) {
        setItems((prev) => prev.filter((x) => x.public_id !== updated.public_id))
        setTotal((t) => Math.max(0, t - 1))
        setExpandedId((cur) => (cur === item.public_id ? null : cur))
        setDrafts((prev) => {
          const next = { ...prev }
          delete next[item.public_id]
          return next
        })
      } else {
        setItems((prev) =>
          prev.map((x) => (x.public_id === updated.public_id ? updated : x)),
        )
        setDrafts((prev) => ({
          ...prev,
          [item.public_id]: { status: updated.status, notes: updated.notes ?? '' },
        }))
      }
    } catch (err) {
      setError(errorText(err))
    } finally {
      setSavingId(null)
    }
  }

  const start = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1
  const end = start + items.length - 1

  return (
    <Container className="py-4 py-lg-5 fade-in">
      <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-4">
        <h1 className="h3 fw-bold mb-0">Applications</h1>
        <Link to="/recruiter/jobs" className="btn btn-outline-secondary">
          Back to my jobs
        </Link>
      </div>
      {error && (
        <Alert variant="danger" className="py-2">
          {error}
        </Alert>
      )}

      <Card className="filter-banner mb-3">
        <Card.Body className="p-3 p-lg-4">
          <Row className="g-3">
            <Col md={4}>
              <Form.Group controlId="board-job">
                <Form.Label>Job role</Form.Label>
                <Form.Select
                  value={jobPublicId}
                  onChange={(e) => setJobPublicId(e.target.value)}
                >
                  <option value="">All jobs</option>
                  {jobs.map((job) => (
                    <option key={job.public_id} value={job.public_id}>
                      {job.title}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>
            </Col>
            <Col sm={6} md={3}>
              <Form.Group controlId="board-date-from">
                <Form.Label>Applied from</Form.Label>
                <DatePicker
                  selected={dateFrom}
                  onChange={(d: Date | null) => setDateFrom(d)}
                  selectsStart
                  startDate={dateFrom}
                  endDate={dateTo}
                  maxDate={dateTo ?? undefined}
                  dateFormat="yyyy-MM-dd"
                  isClearable
                  placeholderText="From"
                  className="form-control"
                  autoComplete="off"
                />
              </Form.Group>
            </Col>
            <Col sm={6} md={3}>
              <Form.Group controlId="board-date-to">
                <Form.Label>Applied to</Form.Label>
                <DatePicker
                  selected={dateTo}
                  onChange={(d: Date | null) => setDateTo(d)}
                  selectsEnd
                  startDate={dateFrom}
                  endDate={dateTo}
                  minDate={dateFrom ?? undefined}
                  dateFormat="yyyy-MM-dd"
                  isClearable
                  placeholderText="To"
                  className="form-control"
                  autoComplete="off"
                />
              </Form.Group>
            </Col>
            <Col md={2} className="d-flex align-items-end">
              <Button variant="outline-secondary" className="w-100" onClick={resetFilters}>
                Clear
              </Button>
            </Col>
          </Row>
        </Card.Body>
      </Card>

      <Nav
        variant="pills"
        activeKey={statusFilter || 'all'}
        onSelect={(k) => setStatusFilter(k === 'all' ? '' : (k as ApplicationStatus))}
        className="mb-4 flex-wrap gap-1"
      >
        <Nav.Item>
          <Nav.Link eventKey="all">All</Nav.Link>
        </Nav.Item>
        {STATUSES.map((status) => (
          <Nav.Item key={status}>
            <Nav.Link eventKey={status} className="text-capitalize">
              {status}
            </Nav.Link>
          </Nav.Item>
        ))}
      </Nav>

      {loading ? (
        <p className="text-secondary">
          <Spinner animation="border" size="sm" /> Loading applications...
        </p>
      ) : items.length === 0 ? (
        <p className="text-secondary">No applications match this filter.</p>
      ) : (
        <Table hover responsive className="align-middle board-table">
          <thead>
            <tr>
              <th className="board-caret-col" />
              <th>Job role</th>
              <th>Candidate</th>
              <th>Status</th>
              <th className="text-nowrap">Date applied</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const draft = drafts[item.public_id]
              const saving = savingId === item.public_id
              const open = expandedId === item.public_id
              return (
                <Fragment key={item.public_id}>
                  <tr
                    className={`board-row${open ? ' active' : ''}`}
                    onClick={() => toggleExpanded(item.public_id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        toggleExpanded(item.public_id)
                      }
                    }}
                  >
                    <td className="board-caret-col">
                      <Caret open={open} />
                    </td>
                    <td>{item.job_title}</td>
                    <td>
                      <div>{item.candidate_name}</div>
                      <div className="text-secondary small">{item.candidate_email}</div>
                    </td>
                    <td>
                      <StatusBadge status={item.status} />
                    </td>
                    <td className="text-nowrap">{formatDateTime(item.created_at)}</td>
                  </tr>
                  {open && (
                    <tr className="board-detail">
                      <td colSpan={5}>
                        <div className="p-3 p-lg-4">
                          <Row className="g-3 mb-2">
                            <Col md={5}>
                              <div>
                                <strong>{item.candidate_name}</strong>
                                <div className="text-secondary small">
                                  {item.candidate_email}
                                </div>
                              </div>
                            </Col>
                            <Col md={7}>
                              <div className="text-secondary small">
                                {[item.candidate_phone, item.candidate_location]
                                  .filter(Boolean)
                                  .join(' \u00b7 ')}
                              </div>
                              <div className="small">
                                <a
                                  href={item.resume_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  View resume
                                </a>
                                {item.linkedin_url ? (
                                  <span>
                                    {' \u00b7 '}
                                    <a
                                      href={item.linkedin_url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                    >
                                      LinkedIn
                                    </a>
                                  </span>
                                ) : null}
                                {item.portfolio_url ? (
                                  <span>
                                    {' \u00b7 '}
                                    <a
                                      href={item.portfolio_url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                    >
                                      Portfolio
                                    </a>
                                  </span>
                                ) : null}
                              </div>
                            </Col>
                          </Row>
                          {item.cover_letter ? (
                            <p className="job-desc mb-2">
                              <strong>Cover letter:</strong> {item.cover_letter}
                            </p>
                          ) : null}
                          {item.notes ? (
                            <p className="job-desc mb-3">
                              <strong>Notes:</strong> {item.notes}
                            </p>
                          ) : null}
                          {draft && (
                            <Form
                              onSubmit={(e) => {
                                e.preventDefault()
                                void handleSave(item)
                              }}
                            >
                              <hr className="my-3" />
                              <Row className="g-3 mb-3">
                                <Col md={4}>
                                  <Form.Group controlId={`app-status-${item.public_id}`}>
                                    <Form.Label>Status</Form.Label>
                                    <Form.Select
                                      value={draft.status}
                                      onChange={(e) =>
                                        setDraft(item.public_id, {
                                          status: e.target.value as ApplicationStatus,
                                        })
                                      }
                                    >
                                      {STATUSES.map((status) => (
                                        <option key={status} value={status}>
                                          {status}
                                        </option>
                                      ))}
                                    </Form.Select>
                                  </Form.Group>
                                </Col>
                                <Col md={8}>
                                  <Form.Group controlId={`app-notes-${item.public_id}`}>
                                    <Form.Label>Notes</Form.Label>
                                    <Form.Control
                                      as="textarea"
                                      rows={2}
                                      value={draft.notes}
                                      onChange={(e) =>
                                        setDraft(item.public_id, { notes: e.target.value })
                                      }
                                    />
                                  </Form.Group>
                                </Col>
                              </Row>
                              <Button type="submit" variant="primary" disabled={saving}>
                                {saving ? <Spinner animation="border" size="sm" /> : 'Save status'}
                              </Button>
                            </Form>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              )
            })}
          </tbody>
        </Table>
      )}

      {!loading && total > 0 && (
        <div className="d-flex align-items-center justify-content-center gap-3 mt-4">
          <Button
            variant="outline-secondary"
            disabled={!prevCursor}
            onClick={goPrev}
          >
            Prev
          </Button>
          <span className="text-secondary small">
            Showing {start}{'\u2013'}{end} of {total}
          </span>
          <Button
            variant="outline-secondary"
            disabled={!nextCursor}
            onClick={goNext}
          >
            Next
          </Button>
        </div>
      )}
    </Container>
  )
}
