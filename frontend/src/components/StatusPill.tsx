import type { ApplicationStatus } from '../types'

export default function StatusPill({ status }: { status: ApplicationStatus }) {
  return <span className={`status-pill status-${status}`}>{status}</span>
}
