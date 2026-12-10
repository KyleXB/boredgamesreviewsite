import { Link } from 'react-router'
import './AccessPages.css'


export function UnauthorizedPage() {
  return (
    <main className="access-page">
      <section className="access-card">
        <p className="access-code">401</p>
        <h1 className="access-title">Log in required</h1>
        <p className="access-message">
          Log in to access this page.
        </p>

        <div className="access-actions">
          <Link to="/login" className="access-link access-link--primary">
            Log in
          </Link>
          <Link to="/" className="access-link access-link--secondary">
            Go to Home page
          </Link>
        </div>
      </section>
    </main>
  )
}

export function ForbiddenPage() {
  return (
    <main className="access-page">
      <section className="access-card">
        <p className="access-code">403</p>
        <h1 className="access-title">Access denied</h1>
        <p className="access-message">
          You are not permitted to access this area.
        </p>

        <div className="access-actions">
          <Link to="/" className="access-link access-link--primary">
            Go to Home page
          </Link>
        </div>
      </section>
    </main>
  )
}

export function NotFoundPage() {
  return (
    <main className="access-page">
      <section className="access-card">
        <p className="access-code">404</p>
        <h1 className="access-title">Page not found</h1>
        <p className="access-message">
          The page you’re looking for doesn’t exist or may have moved.
        </p>

        <div className="access-actions">
          <Link to="/" className="access-link access-link--primary">
            Go to Home page
          </Link>
        </div>
      </section>
    </main>
  )
}