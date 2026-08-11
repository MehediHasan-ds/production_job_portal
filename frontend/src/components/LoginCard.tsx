import { Card, Container } from 'react-bootstrap'
import type { ReactNode } from 'react'

export default function LoginCard({
  title,
  hint,
  children,
}: {
  title: string
  hint: string
  children: ReactNode
}) {
  return (
    <Container className="py-5 d-flex justify-content-center">
      <Card className="w-100 shadow-sm fade-in" style={{ maxWidth: 460 }}>
        <Card.Body className="p-4 p-md-5">
          <h1 className="h3 fw-semibold mb-1">{title}</h1>
          <p className="text-secondary small mb-4">{hint}</p>
          {children}
        </Card.Body>
      </Card>
    </Container>
  )
}
