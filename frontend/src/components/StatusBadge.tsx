import { Badge } from 'react-bootstrap'
import type { ApplicationStatus } from '../types'

const COLORS: Record<ApplicationStatus, string> = {
  submitted: 'warning',
  reviewing: 'dark',
  interview: 'secondary',
  offer: 'success',
  rejected: 'danger',
}

export default function StatusBadge({ status }: { status: ApplicationStatus }) {
  return (
    <Badge bg={COLORS[status]} className="text-capitalize">
      {status}
    </Badge>
  )
}
