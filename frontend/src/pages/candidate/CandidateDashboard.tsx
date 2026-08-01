import { useEffect, useState } from 'react'
import { api } from '../../api'
import { useAuth } from '../../auth'
import type { ApplicationStatusOut } from '../../types'
import ErrorBox from '../../components/ErrorBox'
import Spinner from '../../components/Spinner'
import StatusPill from '../../components/StatusPill'

export default function CandidateDashboard() {
  const { candidate } = useAuth()
  const [items, setItems] = useState<ApplicationStatusOut[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    api
      .myApplications()
      .then((result) => {
        if (!cancelled) setItems(result)
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'failed to load applications')
      })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className="container section">
      <h1>My Dashboard</h1>
      <p className="muted">Signed in as {candidate?.email}.</p>
      <ErrorBox message={error} />
      {!items && !error ? (
        <p>
          <Spinner /> Loading applications...
        </p>
      ) : items && items.length === 0 ? (
        <p className="muted">You have not applied to any positions yet.</p>
      ) : (
        items?.map((item) => (
          <div key={item.job_id} className="card">
            <div className="actions">
              <strong>{item.job_title}</strong>
              <span className="spacer" />
              <StatusPill status={item.status} />
            </div>
            <div className="muted">
              Updated {new Date(item.updated_at).toLocaleDateString()}
            </div>
          </div>
        ))
      )}
    </div>
  )
}
