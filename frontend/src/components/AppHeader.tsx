import { Button, Container, Nav, Navbar } from 'react-bootstrap'
import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '../auth'

export default function AppHeader() {
  const { candidate, recruiter, clearSession } = useAuth()

  return (
    <Navbar bg="dark" data-bs-theme="dark" expand="lg" className="py-3" sticky="top">
      <Container>
        <Navbar.Brand as={Link} to="/" className="brand fw-bold">
          Job<span className="brand-accent">Portal</span>
        </Navbar.Brand>
        <Navbar.Toggle aria-controls="top-nav" />
        <Navbar.Collapse id="top-nav">
          <Nav className="ms-auto align-items-lg-center gap-lg-2 py-2 py-lg-0">
            <Nav.Link as={NavLink} to="/">
              Jobs
            </Nav.Link>
            <Nav.Link as={NavLink} to="/status">
              My Status
            </Nav.Link>
            {candidate ? (
              <>
                <Nav.Link as={NavLink} to="/dashboard">
                  Dashboard
                </Nav.Link>
                <Button variant="outline-light" size="sm" className="ms-lg-2" onClick={() => clearSession()}>
                  Logout
                </Button>
              </>
            ) : (
              <>
                <Nav.Link as={NavLink} to="/login">
                  Candidate Login
                </Nav.Link>
                {recruiter ? (
                  <>
                    <Link className="btn btn-success btn-sm ms-lg-2" to="/recruiter/jobs">
                      Recruiter Portal
                    </Link>
                    <Button variant="outline-light" size="sm" className="ms-lg-2" onClick={() => clearSession()}>
                      Logout
                    </Button>
                  </>
                ) : (
                  <Link className="btn btn-success btn-sm ms-lg-2" to="/recruiter/login">
                    Recruiter Portal
                  </Link>
                )}
              </>
            )}
          </Nav>
        </Navbar.Collapse>
      </Container>
    </Navbar>
  )
}
