import { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router'
import { useAuth } from '../../context/AuthContext'
import { getAuthReturnPath } from '../../utils/authNavigation'
import './AuthPages.css'

// Logs in through AuthContext, which saves the login in the browser
// (localStorage), so you stay logged in after leaving this page and after
// reloading or reopening the site, until you log out or the token expires.
export default function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { login, isAuthenticated, user } = useAuth()

  // Where to go after logging in: the page that sent you here, or the home page
  const returnTo = getAuthReturnPath(location.state?.from)

  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [invalid, setInvalid] = useState({ identifier: false, password: false })
  const [message, setMessage] = useState({ text: '', type: '' })
  const [loading, setLoading] = useState(false)

  const [showPassword, setShowPassword] = useState(false)

  // Already logged in (e.g. opened /login again): go back
  useEffect(() => {
    if (isAuthenticated && !loading) navigate(returnTo, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated])

  const clearError = (field) => {
    setInvalid((prev) => ({ ...prev, [field]: false }))
    setMessage({ text: '', type: '' })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const trimmed = identifier.trim()
    const identifierOk = trimmed.length > 0
    const passwordOk = password.length > 0

    setInvalid({ identifier: !identifierOk, password: !passwordOk })

    if (!identifierOk) return setMessage({ text: 'Please enter your e-mail or username.', type: 'error' })
    if (!passwordOk) return setMessage({ text: 'Please enter your password.', type: 'error' })

    setLoading(true)
    try {
      // The backend accepts either an e-mail or a username
      const loggedInUser = await login(trimmed, password)
      setMessage({ text: `Logged in as ${loggedInUser.username}.`, type: 'success' })
      navigate(returnTo, { replace: true })
    } catch (err) {
      const text = err.message === 'Failed to fetch'
        ? 'The server did not respond. Check that the backend is running.'
        : err.message === 'Invalid credentials.'
          ? 'Incorrect e-mail/username or password.'
          : err.message
      setInvalid({ identifier: true, password: true })
      setMessage({ text, type: 'error' })
    } finally {
      setLoading(false)
    }
  }

  // Carry over the e-mail if one was typed, so it's pre-filled
  const goToForgot = () => {
    const trimmed = identifier.trim()
    navigate(trimmed.includes('@') ? `/forgot?email=${encodeURIComponent(trimmed)}` : '/forgot')
  }

  if (isAuthenticated && !loading) {
    return (
      <div className="auth-page">
        <p className="auth-message success" role="status">You're logged in as {user?.username}.</p>
      </div>
    )
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <header className="auth-heading">
          <h1>Bored Games</h1>
          <h2>Welcome back!</h2>
        </header>

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <div className="auth-field">
            <label htmlFor="identifier">E-mail or username</label>
            <input
              type="text"
              id="identifier"
              autoComplete="username"
              value={identifier}
              className={invalid.identifier ? 'invalid' : ''}
              onChange={(e) => { setIdentifier(e.target.value); clearError('identifier') }}
            />
          </div>

          <div className="auth-field">
            <label htmlFor="password">Password</label>
            <div className="auth-password-wrap">
              <input
                type={showPassword ? 'text' : 'password'}
                id="password"
                autoComplete="current-password"
                value={password}
                className={invalid.password ? 'invalid' : ''}
                onChange={(e) => {
                  setPassword(e.target.value)
                  clearError('password')
                }}
              />
              <button
                type="button"
                className="auth-password-toggle"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((visible) => !visible)}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
              </button>
            </div>
          </div>

          <button type="submit" className="auth-primary-btn" disabled={loading}>
            {loading ? 'Signing in…' : 'Continue'}
          </button>

          <div className="auth-secondary">
            <button type="button" onClick={goToForgot}>Forgot your password?</button>
            <button type="button" onClick={() => navigate('/register', { state: { from: returnTo } })}>Create an account</button>
          </div>

          <p className={`auth-message ${message.type}`} role="status">{message.text}</p>
        </form>
      </section>
    </main>
  )
}
