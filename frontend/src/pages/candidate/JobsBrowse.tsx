import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api'
import type { Job } from '../../types'
import ErrorBox from '../../components/ErrorBox'
import Spinner from '../../components/Spinner'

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
      setError(e instanceof Error ? e.message : 'failed to load jobs')
    } finally {
      setLoading(false)
      setLoadingMore(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <div className="container section">
      <h1>Open Positions</h1>
      <ErrorBox message={error} />
      {loading ? (
        <p>
          <Spinner /> Loading jobs...
        </p>
      ) : jobs.length === 0 ? (
        <p className="muted">No open positions right now.</p>
      ) : (
        jobs.map((job) => (
          <Link key={job.id} to={`/jobs/${job.id}`} className="card job-row">
            <h3>{job.title}</h3>
            <div className="job-meta">
              {job.location ?? 'Remote'}
              {job.salary_range ? ` \u00b7 ${job.salary_range}` : ''}
            </div>
            <p className="job-desc">{job.description}</p>
          </Link>
        ))
      )}
      {nextCursor && (
        <div className="actions mt-2">
          <button
            className="button"
            disabled={loadingMore}
            onClick={() => {
              setLoadingMore(true)
              void load(nextCursor)
            }}
          >
            {loadingMore ? <Spinner /> : 'Load more'}
          </button>
        </div>
      )}
    </div>
  )
}
