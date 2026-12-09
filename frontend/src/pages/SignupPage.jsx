import { useState } from 'react'
import { useNavigate } from 'react-router'
import './AuthPages.css'

const API_BASE_URL = 'http://localhost:3001/api'

const MIN_PASSWORD_LENGTH = 8

const PASSWORD_GUIDELINES = 'At least 8 characters, at least one number, and at least one uppercase letter.'

const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)

// Creates the account in the database via the backend.
async function createAccount({ email, username, password }) {
  const res = await fetch(`${API_BASE_URL}/accounts/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, username, password })
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'Could not create account.')
  return data // { user, token }
}

export default function SignupPage() {
  const navigate = useNavigate()

  const [email, setEmail] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [invalid, setInvalid] = useState({})
  const [message, setMessage] = useState({ text: '', type: '' })
  const [loading, setLoading] = useState(false)

  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)

  const passwordsMatch = confirm.length > 0 && confirm === password

  const clearError = (field) => {
    setInvalid((prev) => ({ ...prev, [field]: false }))
    setMessage({ text: '', type: '' })
  }

  const fail = (field, text) => {
    setInvalid((prev) => ({ ...prev, [field]: true }))
    setMessage({ text, type: 'error' })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const trimmedUsername = username.trim()
    const trimmedEmail = email.trim()

    if (trimmedUsername.length < 3 || trimmedUsername.length > 30) 
      return fail('username', 'Username must be between 3 and 30 characters.')
    if (!isValidEmail(trimmedEmail)) 
      return fail('email', 'Please enter a valid e-mail.')
    if (password.length < MIN_PASSWORD_LENGTH)
      return fail('password', `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`)
    if (!confirm) return fail('confirm', 'Please repeat your password.')
    if (password !== confirm) return fail('confirm', 'The passwords do not match.')

    setLoading(true)
    try {
      await createAccount({
        email: trimmedEmail,
        username: trimmedUsername,
        password
      })
      setMessage({ text: `Account created. You can now log in.`, type: 'success' })
      setEmail('')
      setUsername('')
      setPassword('')
      setConfirm('')
    } catch (err) {
      const text = err.message === 'Failed to fetch'
        ? 'The server did not respond.' : err.message
      // Point at the field the server complained about
      const field = /username/i.test(text) ? 'username'
        : /email/i.test(text) ? 'email'
        : /password/i.test(text) ? 'password'
        : null
      if (field) fail(field, text)
      else setMessage({ text, type: 'error' })
    } finally {
      setLoading(false)
    }
  }

  const confirmClass = invalid.confirm ? 'invalid' : passwordsMatch ? 'valid' : ''

  return (
    <main className="auth-page">
      <section className="auth-card">
        <header className="auth-heading">
          <h1>Bored Games</h1>
          <h2>Join us!</h2>
        </header>

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <div className="auth-field">
            <label htmlFor="username">Username</label>
            <input
              type="text"
              id="username"
              autoComplete="username"
              maxLength={30}
              value={username}
              className={invalid.username ? 'invalid' : ''}
              onChange={(e) => { setUsername(e.target.value); clearError('username') }}
            />
          </div>
          
          <div className="auth-field">
            <label htmlFor="email">E-mail</label>
            <input
              type="email"
              id="email"
              autoComplete="email"
              value={email}
              className={invalid.email ? 'invalid' : ''}
              onChange={(e) => { setEmail(e.target.value); clearError('email') }}
            />
          </div>

          <div className="auth-field">
            <div className="auth-label-row">
              <label htmlFor="password">Password</label>
              <span className="info-bubble-wrap">
                <button
                  type="button"
                  className="info-bubble"
                  aria-label="Password requirements"
                  aria-describedby="password-guidelines-tooltip"
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') e.currentTarget.blur()
                  }}
                >
                  ?
                </button>
                <span id="password-guidelines-tooltip" role="tooltip" className="info-tooltip">
                  {PASSWORD_GUIDELINES}
                </span>
              </span>
            </div>
            <div className="auth-password-wrap">
              <input
                type={showPassword ? 'text' : 'password'}
                id="password"
                autoComplete="new-password"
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

          <div className="auth-field">
            <label htmlFor="confirm">Repeat password</label>
            <div className="auth-password-wrap">
              <input
                type={showConfirm ? 'text' : 'password'}
                id="confirm"
                autoComplete="new-password"
                value={confirm}
                className={confirmClass}
                onChange={(e) => { setConfirm(e.target.value); clearError('confirm') }}
              />
              <button
                type="button"
                className="auth-password-toggle"
                aria-label={showConfirm ? 'Hide repeat' : 'Show repeat'}
                aria-pressed={showConfirm}
                onClick={() => setShowConfirm((visible) => !visible)}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
              </button>
              </div>
          </div>

          <button type="submit" className="auth-primary-btn" disabled={loading}>
            {loading ? 'Creating…' : 'Create account'}
          </button>

          <div className="auth-secondary">
            <button type="button" onClick={() => navigate('/login')}>
              Already have an account
            </button>
          </div>

          <p className={`auth-message ${message.type}`} role="status">{message.text}</p>
        </form>
      </section>
    </main>
  )
}
