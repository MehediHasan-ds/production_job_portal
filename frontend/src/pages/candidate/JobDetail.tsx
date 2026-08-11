import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { Alert, Button, Card, Col, Container, Form, Row, Spinner } from 'react-bootstrap'
import { api } from '../../api'
import { errorText } from '../../errorText'
import type { Job } from '../../types'
import { formatDateTime } from '../../format'

interface ApplyForm {
  name: string
  email: string
  phone: string
  current_location: string
  resume_url: string
  cover_letter: string
  linkedin_url: string
  portfolio_url: string
  password: string
  password_confirm: string
}

type DraftFields = Omit<ApplyForm, 'password' | 'password_confirm'>

const EMPTY_FORM: ApplyForm = {
  name: '',
  email: '',
  phone: '',
  current_location: '',
  resume_url: '',
  cover_letter: '',
  linkedin_url: '',
  portfolio_url: '',
  password: '',
  password_confirm: '',
}

const DRAFT_PREFIX = 'jobapply:'

function loadDraft(publicId: string): DraftFields | null {
  try {
    const raw = localStorage.getItem(DRAFT_PREFIX + publicId)
    return raw ? (JSON.parse(raw) as DraftFields) : null
  } catch {
    return null
  }
}

function saveDraft(publicId: string, draft: DraftFields) {
  try {
    localStorage.setItem(DRAFT_PREFIX + publicId, JSON.stringify(draft))
  } catch {
    
  }
}

function clearDraft(publicId: string) {
  try {
    localStorage.removeItem(DRAFT_PREFIX + publicId)
  } catch {
    
  }
}

export default function JobDetail() {
  const { id } = useParams<{ id: string }>()
  const location = useLocation()
  const passedJob = (location.state as { job?: Job } | null)?.job

  const [job, setJob] = useState<Job | null>(passedJob ?? null)
  const [loading, setLoading] = useState(!passedJob)
  const [error, setError] = useState<string | null>(null)

  const [form, setForm] = useState<ApplyForm>(EMPTY_FORM)
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const [noteKind, setNoteKind] = useState<'success' | 'info' | null>(null)
  const submitTimerRef = useRef<number | null>(null)

  useEffect(
    () => () => {
      if (submitTimerRef.current !== null) window.clearTimeout(submitTimerRef.current)
    },
    [],
  )

  function applyDraft(publicId: string) {
    const draft = loadDraft(publicId)
    setForm(draft ? { ...EMPTY_FORM, ...draft } : EMPTY_FORM)
  }

  useEffect(() => {
    if (passedJob) {
      setJob(passedJob)
      setLoading(false)
      applyDraft(passedJob.public_id)
      return
    }
    let cancelled = false
    async function findJob() {
      if (!id) {
        setError('job not found')
        setLoading(false)
        return
      }
      try {
        const found = await api.publicJob(id)
        if (cancelled) return
        setJob(found)
        setError(null)
        applyDraft(found.public_id)
      } catch (e) {
        if (!cancelled) setError(errorText(e))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void findJob()
    return () => {
      cancelled = true
    }
  }, [id, passedJob])

  if (loading) {
    return (
      <Container className="py-5">
        <p className="text-secondary">
          <Spinner animation="border" size="sm" /> Loading...
        </p>
      </Container>
    )
  }

  if (error) {
    return (
      <Container className="py-5">
        <Alert variant="danger" className="py-2">
          {error}
        </Alert>
        <Link to="/" className="text-decoration-none">
          &larr; Back to jobs
        </Link>
      </Container>
    )
  }

  if (!job) return null

  const currentJob = job

  function setField(field: keyof ApplyForm, value: string) {
    setForm((prev) => {
      const next = { ...prev, [field]: value }
      const { password: _p, password_confirm: _pc, ...draft } = next
      saveDraft(currentJob.public_id, draft)
      return next
    })
    setNote(null)
    setNoteKind(null)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setNote(null)
    setNoteKind(null)
    const required: [keyof ApplyForm, string][] = [
      ['name', 'full name'],
      ['email', 'email'],
      ['phone', 'phone number'],
      ['current_location', 'current location'],
      ['resume_url', 'resume / CV URL'],
      ['linkedin_url', 'LinkedIn profile'],
    ]
    for (const [key, label] of required) {
      if (!form[key].trim()) {
        setError(`${label} is required`)
        return
      }
    }
    const urls: [keyof ApplyForm, string, boolean][] = [
      ['resume_url', 'resume / CV URL', true],
      ['linkedin_url', 'LinkedIn profile', true],
      ['portfolio_url', 'portfolio / website', false],
    ]
    for (const [key, label, mustHave] of urls) {
      const raw = form[key].trim()
      if (!raw) {
        if (mustHave) {
          setError(`${label} is required`)
          return
        }
        continue
      }
      let parsed: URL
      try {
        parsed = new URL(raw)
      } catch {
        setError(`${label} must be an absolute http(s) URL`)
        return
      }
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        setError(`${label} must be an absolute http(s) URL`)
        return
      }
    }
    if (form.password.length < 8) {
      setError('password must be at least 8 characters')
      return
    }
    if (form.password !== form.password_confirm) {
      setError('passwords do not match')
      return
    }
    setSubmitting(true)
    try {
      const { created } = await api.apply(currentJob.public_id, {
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
        current_location: form.current_location.trim(),
        resume_url: form.resume_url.trim(),
        cover_letter: form.cover_letter.trim(),
        linkedin_url: form.linkedin_url.trim(),
        portfolio_url: form.portfolio_url.trim(),
        password: form.password,
        password_confirm: form.password_confirm,
      })
      clearDraft(currentJob.public_id)
      setForm(EMPTY_FORM)
      setSubmitted(true)
      if (submitTimerRef.current !== null) window.clearTimeout(submitTimerRef.current)
      submitTimerRef.current = window.setTimeout(() => setSubmitted(false), 3000)
      if (created) {
        setNote(
          'Application received. Track it in My Status, or log in to your account dashboard.',
        )
        setNoteKind('success')
      } else {
        setNote('You have already applied to this position.')
        setNoteKind('info')
      }
    } catch (e) {
      const message = e instanceof Error ? e.message : 'failed to submit application'
      setError((e as { retryAfter?: number })?.retryAfter
        ? `${message} (retry after ${(e as { retryAfter: number }).retryAfter}s)`
        : message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Container className="py-4 py-lg-5 fade-in">
      <Link to="/" className="text-decoration-none">
        &larr; All jobs
      </Link>
      <h1 className="h2 fw-bold mt-3 mb-1">{job.title}</h1>
      <div className="job-meta text-secondary small mb-4">
        {job.location ?? 'Remote'}
        {job.salary_range ? ` \u00b7 ${job.salary_range}` : ''}
        <div>Posted {formatDateTime(job.created_at)}</div>
      </div>

      <Row className="g-4">
        <Col lg={7}>
          <h2 className="h5 fw-semibold mb-3">About the role</h2>
          {job.public_sections && job.public_sections.length > 0 ? (
            job.public_sections.map((s) => (
              <div key={s.key} className="mb-4">
                <h3 className="h6 fw-semibold mb-2">{s.label}</h3>
                <p className="job-desc">{s.content}</p>
              </div>
            ))
          ) : (
            <p className="job-desc">{job.description}</p>
          )}
        </Col>

        <Col lg={5}>
          <div className="sticky-sidebar">
            <Card className="shadow-sm fade-in">
              <Card.Body className="p-4">
                <h2 className="h5 fw-semibold mb-1">Apply</h2>
                <p className="text-secondary small">
                  Creates an applicant account with the password below; registration is
                  processed in the background. Your typed answers are saved in this
                  browser in case you need to reload.
                </p>
                {error && (
                  <Alert variant="danger" className="py-2">
                    {error}
                  </Alert>
                )}
                <Form onSubmit={handleSubmit}>
                  <h3 className="h6 fw-semibold mt-4 mb-3">Your application</h3>
                  <Form.Group className="mb-3" controlId="apply-name">
                    <Form.Label>
                      Full name <span className="text-danger">*</span>
                    </Form.Label>
                    <Form.Control
                      value={form.name}
                      onChange={(e) => setField('name', e.target.value)}
                      autoComplete="name"
                    />
                  </Form.Group>
                  <Form.Group className="mb-3" controlId="apply-email">
                    <Form.Label>
                      Email address <span className="text-danger">*</span>
                    </Form.Label>
                    <Form.Control
                      type="email"
                      value={form.email}
                      onChange={(e) => setField('email', e.target.value)}
                      autoComplete="email"
                    />
                  </Form.Group>
                  <Form.Group className="mb-3" controlId="apply-phone">
                    <Form.Label>
                      Phone number <span className="text-danger">*</span>
                    </Form.Label>
                    <Form.Control
                      type="tel"
                      value={form.phone}
                      onChange={(e) => setField('phone', e.target.value)}
                      autoComplete="tel"
                    />
                  </Form.Group>
                  <Form.Group className="mb-3" controlId="apply-location">
                    <Form.Label>
                      Current location <span className="text-danger">*</span>
                    </Form.Label>
                    <Form.Control
                      value={form.current_location}
                      onChange={(e) => setField('current_location', e.target.value)}
                      autoComplete="address-level2"
                      placeholder="City, Country"
                    />
                  </Form.Group>
                  <Form.Group className="mb-3" controlId="apply-resume">
                    <Form.Label>
                      Resume / CV URL <span className="text-danger">*</span>
                    </Form.Label>
                    <Form.Control
                      type="url"
                      value={form.resume_url}
                      onChange={(e) => setField('resume_url', e.target.value)}
                      placeholder="https://example.com/my-resume.pdf"
                      autoComplete="url"
                    />
                    <Form.Text className="text-secondary">
                      Absolute http(s) URL only.
                    </Form.Text>
                  </Form.Group>
                  <Form.Group className="mb-3" controlId="apply-linkedin">
                    <Form.Label>
                      LinkedIn profile <span className="text-danger">*</span>
                    </Form.Label>
                    <Form.Control
                      type="url"
                      value={form.linkedin_url}
                      onChange={(e) => setField('linkedin_url', e.target.value)}
                      placeholder="https://linkedin.com/in/your-profile"
                      autoComplete="url"
                    />
                    <Form.Text className="text-secondary">
                      Absolute http(s) URL only.
                    </Form.Text>
                  </Form.Group>

                  <h3 className="h6 fw-semibold mt-4 mb-3">Create your account</h3>
                  <Form.Group className="mb-3" controlId="apply-password">
                    <Form.Label>
                      Password <span className="text-danger">*</span>
                    </Form.Label>
                    <Form.Control
                      type="password"
                      value={form.password}
                      onChange={(e) => setField('password', e.target.value)}
                      autoComplete="new-password"
                    />
                    <Form.Text className="text-secondary">At least 8 characters.</Form.Text>
                  </Form.Group>
                  <Form.Group className="mb-3" controlId="apply-password-confirm">
                    <Form.Label>
                      Confirm password <span className="text-danger">*</span>
                    </Form.Label>
                    <Form.Control
                      type="password"
                      value={form.password_confirm}
                      onChange={(e) => setField('password_confirm', e.target.value)}
                      autoComplete="new-password"
                    />
                  </Form.Group>
                  <Form.Group className="mb-3" controlId="apply-cover-letter">
                    <Form.Label>
                      Cover letter <span className="optional-tag">(optional)</span>
                    </Form.Label>
                    <Form.Control
                      as="textarea"
                      rows={4}
                      value={form.cover_letter}
                      onChange={(e) => setField('cover_letter', e.target.value)}
                      placeholder="Why are you a good fit for this role?"
                    />
                  </Form.Group>
                  <Form.Group className="mb-4" controlId="apply-portfolio">
                    <Form.Label>
                      Portfolio / GitHub / website <span className="optional-tag">(optional)</span>
                    </Form.Label>
                    <Form.Control
                      type="url"
                      value={form.portfolio_url}
                      onChange={(e) => setField('portfolio_url', e.target.value)}
                      placeholder="https://github.com/your-handle"
                      autoComplete="url"
                    />
                    <Form.Text className="text-secondary">
                      Absolute http(s) URL only.
                    </Form.Text>
                  </Form.Group>

                  <div className="d-flex flex-wrap align-items-center gap-2">
                    <Button
                      type="submit"
                      variant="success"
                      disabled={submitting || submitted}
                      className="flex-grow-1"
                    >
                      {submitting ? (
                        <Spinner animation="border" size="sm" />
                      ) : submitted ? (
                        'Submitted'
                      ) : (
                        'Submit application'
                      )}
                    </Button>
                    {note && (
                      <span
                        className={`small ${noteKind === 'success' ? 'text-success' : 'text-secondary'}`}
                      >
                        {note}
                      </span>
                    )}
                  </div>
                </Form>
              </Card.Body>
            </Card>
          </div>
        </Col>
      </Row>
    </Container>
  )
}
