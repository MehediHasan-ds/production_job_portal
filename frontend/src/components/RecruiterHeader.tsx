import { Button, Container, Nav, Navbar } from 'react-bootstrap'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth'

export default function RecruiterHeader() {
  const { recruiter, clearSession } = useAuth()
  const navigate = useNavigate()

  function handleLogout() {
    clearSession()
    navigate('/recruiter/login')
  }

  return (
    <Navbar bg="dark" data-bs-theme="dark" expand="lg" className="py-3" sticky="top">
      <Container>
        <Navbar.Brand as={Link} to="/recruiter/jobs" className="brand fw-bold">
          Job<span className="brand-accent">Portal</span> Recruiter
        </Navbar.Brand>
        <Navbar.Toggle aria-controls="recruiter-nav" />
        <Navbar.Collapse id="recruiter-nav">
          <Nav className="ms-auto align-items-lg-center gap-lg-2 py-2 py-lg-0">
            <Nav.Link as={NavLink} to="/recruiter/jobs">
              My Jobs
            </Nav.Link>
            <Nav.Link as={NavLink} to="/recruiter/applications">
              Applications
            </Nav.Link>
            <Nav.Link as={NavLink} to="/">
              Public site
            </Nav.Link>
            {recruiter ? (
              <>
                <span className="text-warning small">{recruiter.email}</span>
                <Button variant="outline-light" size="sm" className="ms-lg-2" onClick={handleLogout}>
                  Logout
                </Button>
              </>
            ) : null}
          </Nav>
        </Navbar.Collapse>
      </Container>
    </Navbar>
  )
}
