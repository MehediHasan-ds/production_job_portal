import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { api } from '../../api'
import type { Job } from '../../types'
import ErrorBox from '../../components/ErrorBox'
import Spinner from '../../components/Spinner'

interface ApplyForm {
  name: string
  email: string
  resume_url: string
  password: string
  password_confirm: string
}

const EMPTY_FORM: ApplyForm = {
  name: '',
  email: '',
  resume_url: '',
  password: '',
  password_confirm: '',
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
  const [result, setResult] = useState<string | null>(null)

  useEffect(() => {
    if (passedJob) return
    let cancelled = false
    async function findJob() {
      try {
        let cursor: string | undefined
        let found: Job | null = null
        do {
          const page = await api.listJobs(cursor, 100)
          found = page.items.find((j) => j.id === Number(id)) ?? null
          if (found) break
          cursor = page.next_cursor ?? undefined
        } while (cursor)
        if (cancelled) return
        setJob(found)
        if (!found) setError('job not found')
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'failed to load job')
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
      <div className="container section">
        <p>
          <Spinner /> Loading...
        </p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="container section">
        <ErrorBox message={error} />
        <p>
          <Link to="/">Back to jobs</Link>
        </p>
      </div>
    )
  }

  if (!job) return null

  const currentJob = job

  function setField(field: keyof ApplyForm, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }))
    setResult(null)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setResult(null)
    const fields: [keyof ApplyForm, string][] = [
      ['name', 'full name'],
      ['email', 'email'],
      ['resume_url', 'resume URL'],
    ]
    for (const [key, label] of fields) {
      if (!form[key].trim()) {
        setError(`${label} is required`)
        return
      }
    }
    let parsed: URL
    try {
      parsed = new URL(form.resume_url)
    } catch {
      setError('resume URL must be an absolute http(s) URL')
      return
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      setError('resume URL must be an absolute http(s) URL')
      return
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
      const app = await api.apply(currentJob.id, {
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        resume_url: form.resume_url.trim(),
        password: form.password,
        password_confirm: form.password_confirm,
      })
      setResult(
        app.status === 'submitted'
          ? 'Application received. Track it in My Status, or log in to your account dashboard.'
          : 'You have already applied to this position.',
      )
      setForm(EMPTY_FORM)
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
    <div className="container section">
      <p>
        <Link to="/">&larr; All jobs</Link>
      </p>
      <h1>{job.title}</h1>
      <div className="job-meta">
        {job.location ?? 'Remote'}
        {job.salary_range ? ` \u00b7 ${job.salary_range}` : ''}
        <div>Posted {new Date(job.created_at).toLocaleDateString()}</div>
      </div>
      <hr className="divider" />
      <div className="grid-2">
        <div>
          <h2>About the role</h2>
          <p className="job-desc">{job.description}</p>
        </div>
        <div className="card">
          <h2>Apply</h2>
          <p className="hint">
            Creates an applicant account with the password below; registration is
            processed in the background.
          </p>
          <ErrorBox message={error} />
          {result && <div className="message message-success">{result}</div>}
          <form onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="apply-name">Full name</label>
              <input
                id="apply-name"
                className="input"
                value={form.name}
                onChange={(e) => setField('name', e.target.value)}
                autoComplete="name"
              />
            </div>
            <div className="field">
              <label htmlFor="apply-email">Email</label>
              <input
                id="apply-email"
                className="input"
                type="email"
                value={form.email}
                onChange={(e) => setField('email', e.target.value)}
                autoComplete="email"
              />
            </div>
            <div className="field">
              <label htmlFor="apply-resume">Resume URL</label>
              <input
                id="apply-resume"
                className="input"
                value={form.resume_url}
                onChange={(e) => setField('resume_url', e.target.value)}
                placeholder="https://example.com/my-resume.pdf"
                autoComplete="url"
              />
              <div className="hint">Absolute http(s) URL only.</div>
            </div>
            <div className="field">
              <label htmlFor="apply-password">Password</label>
              <input
                id="apply-password"
                className="input"
                type="password"
                value={form.password}
                onChange={(e) => setField('password', e.target.value)}
                autoComplete="new-password"
              />
              <div className="hint">At least 8 characters.</div>
            </div>
            <div className="field">
              <label htmlFor="apply-password-confirm">Confirm password</label>
              <input
                id="apply-password-confirm"
                className="input"
                type="password"
                value={form.password_confirm}
                onChange={(e) => setField('password_confirm', e.target.value)}
                autoComplete="new-password"
              />
            </div>
            <button
              type="submit"
              className="button button-accent"
              disabled={submitting}
            >
              {submitting ? <Spinner /> : 'Submit application'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
