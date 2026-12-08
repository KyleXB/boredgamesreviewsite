import { useState } from 'react'
import { useNavigate } from 'react-router'
import './AuthPages.css'

const API_BASE_URL = 'http://localhost:3001/api'

const MIN_PASSWORD_LENGTH = 8

const PASSWORD_GUIDELINES = 'At least 8 characters, at least one number, and at least one uppercase letter.'

const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)

// Creates the account in the database via the backend.
// A moderator code (set as MODERATOR_SIGNUP_CODE in the backend's .env)
// makes the new account a moderator.
async function createAccount({ email, username, password, moderatorCode }) {
  const res = await fetch(`${API_BASE_URL}/accounts/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, username, password, ...(moderatorCode ? { moderatorCode } : {}) })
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
  const [asModerator, setAsModerator] = useState(false)
  const [moderatorCode, setModeratorCode] = useState('')
  const [invalid, setInvalid] = useState({})
  const [message, setMessage] = useState({ text: '', type: '' })
  const [loading, setLoading] = useState(false)

  // Repeat-password box turns green as soon as it matches
  const passwordsMatch = confirm.length > 0 && confirm === password

  const clearError = (field) => {
    setInvalid((prev) => ({ ...prev, [field]: false }))
    setMessage({ text: '', type: '' })
  }

  const fail = (field, text) => {
    setInvalid((prev) => ({ ...prev, [field]: true }))
    setMessage({ text, type: 'error' })
  }

  const toggleModerator = () => {
    setAsModerator((prev) => !prev)
    setModeratorCode('')
    clearError('moderatorCode')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const trimmedEmail = email.trim()
    const trimmedUsername = username.trim()

    if (!isValidEmail(trimmedEmail)) return fail('email', 'Please enter a valid e-mail.')
    if (trimmedUsername.length < 3 || trimmedUsername.length > 30)
      return fail('username', 'Username must be between 3 and 30 characters.')
    if (password.length < MIN_PASSWORD_LENGTH)
      return fail('password', `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`)
    if (!confirm) return fail('confirm', 'Please repeat your password.')
    if (password !== confirm) return fail('confirm', 'The passwords do not match.')
    if (asModerator && !moderatorCode.trim()) return fail('moderatorCode', 'Please enter the moderator code.')

    setLoading(true)
    try {
      const { user } = await createAccount({
        email: trimmedEmail,
        username: trimmedUsername,
        password,
        moderatorCode: asModerator ? moderatorCode.trim() : undefined
      })
      const roleText = user?.role === 'MODERATOR' ? ' as a moderator' : ''
      setMessage({ text: `Account created${roleText}. You can now log in.`, type: 'success' })
      setEmail('')
      setUsername('')
      setPassword('')
      setConfirm('')
      setModeratorCode('')
      setAsModerator(false)
    } catch (err) {
      const text = err.message === 'Failed to fetch'
        ? 'The server did not respond. Check that the backend is running.'
        : err.message
      // Point at the field the server complained about
      const field = /moderator/i.test(text) ? 'moderatorCode'
        : /username/i.test(text) ? 'username'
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
  const submitLabel = asModerator ? 'Create moderator account' : 'Create account'

  return (
    <main className="auth-page">
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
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
          <input
            type="password"
            id="password"
            autoComplete="new-password"
            value={password}
            className={invalid.password ? 'invalid' : ''}
            onChange={(e) => { setPassword(e.target.value); clearError('password') }}
          />
        </div>

        <div className="auth-field">
          <label htmlFor="confirm">Repeat password</label>
          <input
            type="password"
            id="confirm"
            autoComplete="new-password"
            value={confirm}
            className={confirmClass}
            onChange={(e) => { setConfirm(e.target.value); clearError('confirm') }}
          />
        </div>

        {asModerator && (
          <div className="auth-field">
            <label htmlFor="moderatorCode">Moderator code</label>
            <input
              type="password"
              id="moderatorCode"
              autoComplete="off"
              value={moderatorCode}
              className={invalid.moderatorCode ? 'invalid' : ''}
              onChange={(e) => { setModeratorCode(e.target.value); clearError('moderatorCode') }}
            />
          </div>
        )}

        <button type="submit" className="auth-primary-btn" disabled={loading}>
          {loading ? 'Creating…' : submitLabel}
        </button>

        <div className="auth-secondary">
          <button type="button" onClick={() => navigate('/login')}>
            Already have an account
          </button>
          <button type="button" onClick={toggleModerator} aria-pressed={asModerator}>
            {asModerator ? 'Register as regular user' : 'Register as moderator'}
          </button>
        </div>

        <p className={`auth-message ${message.type}`} role="status">{message.text}</p>
      </form>
    </main>
  )
}
