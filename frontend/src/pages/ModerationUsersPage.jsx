import { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../context/AuthContext'
import './AddGamePage.css'
import './ModerationUsersPage.css'

const API_BASE_URL = 'http://localhost:3001/api'

// Moderators and admins: find accounts and ban or unban them.
// Banned accounts stay in the database; they can't log in, and their
// e-mail address can't be used to create a new account.
export default function ModerationUsersPage() {
  const { user, token } = useAuth()
  const isModerator = ['MODERATOR', 'ADMIN'].includes(String(user?.role ?? '').toUpperCase())
  const isAdmin = String(user?.role ?? '').toUpperCase() === 'ADMIN'

  const [query, setQuery] = useState('')
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busyId, setBusyId] = useState(null)
  const timer = useRef(null)

  // Load accounts (search by username, short delay while typing)
  useEffect(() => {
    if (!token || !isModerator) { setLoading(false); return }
    let cancelled = false
    clearTimeout(timer.current)
    timer.current = setTimeout(async () => {
      setLoading(true)
      setError('')
      try {
        const res = await fetch(`${API_BASE_URL}/moderation/users?q=${encodeURIComponent(query.trim())}`, {
          headers: { Authorization: `Bearer ${token}` }
        })
        const data = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error(data.error || 'Could not load accounts.')
        if (!cancelled) setUsers(data)
      } catch (err) {
        if (!cancelled) {
          setError(err.message === 'Failed to fetch'
            ? 'The server did not respond. Check that the backend is running.'
            : err.message)
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }, 250)
    return () => { cancelled = true; clearTimeout(timer.current) }
  }, [query, token, isModerator])

  // Can the logged-in moderator ban/unban this account? (the server checks too)
  const canChange = (account) =>
    account.id !== user?.id &&
    account.role !== 'ADMIN' &&
    (account.role !== 'MODERATOR' || isAdmin)

  // Admins only: make someone a moderator, or a normal user again
  const canChangeRole = (account) =>
    isAdmin && account.id !== user?.id && account.role !== 'ADMIN'

  const setRole = async (account, role) => {
    const question = role === 'MODERATOR'
      ? `Make ${account.username} a moderator? They will be able to add games, remove reviews and ban normal users.`
      : `Remove moderator rights from ${account.username}? They become a normal user.`
    if (!window.confirm(question)) return

    setBusyId(account.id)
    setError('')
    setNotice('')
    try {
      const res = await fetch(
        `${API_BASE_URL}/moderation/users/${encodeURIComponent(account.id)}/role`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ role })
        }
      )
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Could not change the role.')
      setUsers(prev => prev.map(u => (u.id === account.id ? { ...u, ...data.user } : u)))
      setNotice(data.message)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyId(null)
    }
  }

  const setBan = async (account, banned) => {
    const question = banned
      ? `Ban ${account.username}? They won't be able to log in, and their e-mail can't be used for a new account. Their account and reviews are kept.`
      : `Lift the ban on ${account.username}? They will be able to log in again.`
    if (!window.confirm(question)) return

    setBusyId(account.id)
    setError('')
    setNotice('')
    try {
      const res = await fetch(
        `${API_BASE_URL}/moderation/users/${encodeURIComponent(account.id)}/${banned ? 'ban' : 'unban'}`,
        { method: 'POST', headers: { Authorization: `Bearer ${token}` } }
      )
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Could not change the ban.')
      setUsers(prev => prev.map(u => (u.id === account.id ? { ...u, ...data.user } : u)))
      setNotice(data.message)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyId(null)
    }
  }

  if (!token || !isModerator) {
    return (
      <div className="add-game-page">
        <div className="ag-container">
          <h1>Manage users</h1>
          <div className="ag-notice ag-notice-warning">
            Only moderators and admins can manage users. <Link to="/login">Log in</Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="add-game-page">
      <div className="ag-container">
        <div className="ag-header">
          <h1>Manage users</h1>
          <p className="ag-muted">
            Banned accounts stay in the database. They can't log in, and their e-mail address can't be used to create a new account.
            {isAdmin
              ? ' As an admin, you can also make users moderators or remove moderator rights.'
              : ' Only admins can ban moderators.'}
          </p>
        </div>

        <input
          type="search"
          className="mu-search"
          placeholder="Search by username…"
          aria-label="Search users by username"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoFocus
        />

        {notice && <div className="ag-notice ag-notice-success" role="status">{notice}</div>}
        {error && <div className="ag-notice ag-notice-error" role="alert">{error}</div>}

        {loading && users.length === 0 ? (
          <p className="ag-muted">Loading accounts…</p>
        ) : users.length === 0 ? (
          <p className="ag-muted">No accounts found.</p>
        ) : (
          <ul className="mu-list">
            {users.map(account => (
              <li key={account.id} className={account.isBanned ? 'mu-row mu-banned' : 'mu-row'}>
                <div className="mu-info">
                  <strong>{account.username}</strong>
                  {account.role !== 'USER' && <span className="mu-role">{account.role.toLowerCase()}</span>}
                  {account.isBanned && <span className="mu-status">Banned</span>}
                  {account.id === user.id && <span className="ag-muted">(you)</span>}
                  <span className="ag-muted mu-meta">
                    Joined {new Date(account.createdAt).toLocaleDateString()} · {account.reviewCount} {account.reviewCount === 1 ? 'review' : 'reviews'}
                  </span>
                </div>

                <div className="mu-actions">
                {canChangeRole(account) && (
                  account.role === 'MODERATOR' ? (
                    <button
                      type="button"
                      className="ag-small-btn mu-btn"
                      onClick={() => setRole(account, 'USER')}
                      disabled={busyId === account.id}
                    >
                      Remove moderator
                    </button>
                  ) : !account.isBanned && (
                    <button
                      type="button"
                      className="ag-small-btn mu-btn mu-btn-promote"
                      onClick={() => setRole(account, 'MODERATOR')}
                      disabled={busyId === account.id}
                    >
                      Make moderator
                    </button>
                  )
                )}

                {canChange(account) && (
                  account.isBanned ? (
                    <button
                      type="button"
                      className="ag-small-btn mu-btn"
                      onClick={() => setBan(account, false)}
                      disabled={busyId === account.id}
                    >
                      {busyId === account.id ? 'Saving…' : 'Unban'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="ag-small-btn mu-btn mu-btn-danger"
                      onClick={() => setBan(account, true)}
                      disabled={busyId === account.id}
                    >
                      {busyId === account.id ? 'Saving…' : 'Ban'}
                    </button>
                  )
                )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
