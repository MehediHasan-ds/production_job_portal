import { useState } from 'react'
import { api } from '../../api'
import type { ApplicationStatusOut } from '../../types'
import ErrorBox from '../../components/ErrorBox'
import Spinner from '../../components/Spinner'
import StatusPill from '../../components/StatusPill'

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
      setError(err instanceof Error ? err.message : 'lookup failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="container section">
      <h1>Application Status</h1>
      <p className="muted">
        Enter the email you applied with to see the current status of every
        application. For the account dashboard, log in instead.
      </p>
      <form onSubmit={handleSubmit} className="grid" style={{ maxWidth: 420 }}>
        <div className="field">
          <label htmlFor="status-email">Email</label>
          <input
            id="status-email"
            className="input"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
          />
        </div>
        <div>
          <button type="submit" className="button" disabled={loading}>
            {loading ? <Spinner /> : 'Look up status'}
          </button>
        </div>
      </form>
      <ErrorBox message={error} />
      {!loading && searched && items && (
        <div className="mt-2">
          {items.length === 0 ? (
            <p className="muted">No applications found for that email.</p>
          ) : (
            items.map((item) => (
              <div key={item.job_id} className="card">
                <div className="actions">
                  <strong>{item.job_title}</strong>
                  <span className="spacer" />
                  <StatusPill status={item.status} />
                </div>
                <div className="muted">Updated {new Date(item.updated_at).toLocaleDateString()}</div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}
