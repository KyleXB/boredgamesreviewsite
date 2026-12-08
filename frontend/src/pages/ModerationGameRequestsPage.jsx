import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../context/AuthContext'
import './ModerationGameRequestsPage.css'

const API_BASE_URL = 'http://localhost:3001/api'

export default function ModerationGameRequestsPage() {
  const { user, token } = useAuth()
  const isModerator = ['MODERATOR', 'ADMIN'].includes(String(user?.role ?? '').toUpperCase())
  const [requests, setRequests] = useState([])
  const [bggIds, setBggIds] = useState({})
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadRequests = useCallback(async () => {
    if (!token || !isModerator) { setLoading(false); return }
    setLoading(true)
    setError('')
    try {
      const res = await fetch(`${API_BASE_URL}/game-requests/pending`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Could not load game requests.')
      setRequests(data.requests || [])
      setBggIds(current => Object.fromEntries((data.requests || []).map(request => [request.id, current[request.id] ?? request.bggId ?? ''])))
    } catch (err) {
      setError(err.message === 'Failed to fetch' ? 'The server did not respond. Check that the backend is running.' : err.message)
    } finally {
      setLoading(false)
    }
  }, [token, isModerator])

  useEffect(() => { loadRequests() }, [loadRequests])

  const review = async (request, action) => {
    setBusyId(request.id)
    setError('')
    setNotice('')
    try {
      const res = await fetch(`${API_BASE_URL}/game-requests/${encodeURIComponent(request.id)}/${action}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(action === 'approve' ? { bggId: bggIds[request.id] } : {})
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || `Could not ${action} this request.`)
      setRequests(current => current.filter(item => item.id !== request.id))
      setNotice(action === 'approve' ? `Added “${request.title}” to the catalog.` : `Denied “${request.title}”.`)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyId(null)
    }
  }

  if (!isModerator) {
    return <main className="mgr-page"><div className="mgr-container"><div className="mgr-notice mgr-notice-warning" role="alert">Log in as a moderator to access this page. <Link to="/login" state={{ from: '/moderation/game-requests' }}>Log in</Link></div></div></main>
  }

  return (
    <main className="mgr-page">
      <div className="mgr-container">
        <header className="mgr-header">
          <h1>Game requests</h1>
          <p>Review game requests submitted by users.</p>
        </header>
        {error && <div className="mgr-notice mgr-notice-error" role="alert">{error}</div>}
        {notice && <div className="mgr-notice mgr-notice-success" role="status">{notice}</div>}
        {loading ? <p className="mgr-muted">Loading requests…</p> : requests.length === 0 ? (
          <div className="mgr-notice">There are no pending game requests.</div>
        ) : (
          <div className="mgr-list">
            {requests.map(request => {
              const missingBggId = !request.bggId
              const enteredBggId = String(bggIds[request.id] ?? '').trim()
              return (
                <article className="mgr-card" key={request.id}>
                  <div className="mgr-card-heading">
                    <h2>{request.title}</h2>
                    <span className="mgr-type">{request.isExpansion ? 'Expansion' : 'Base game'}</span>
                  </div>
                  <dl className="mgr-details">
                    <div><dt>Requested by</dt><dd>{request.user?.username || 'Unknown user'}</dd></div>
                    <div><dt>Submitted</dt><dd>{new Date(request.createdAt).toLocaleString()}</dd></div>
                    {request.isExpansion && <div><dt>Base game</dt><dd>{request.baseGame?.title || 'Unavailable'}</dd></div>}
                    {request.note && <div className="mgr-note"><dt>Note</dt><dd>{request.note}</dd></div>}
                  </dl>
                  <div className="mgr-controls">
                    <label className="mgr-bgg-field">
                      <span>BoardGameGeek ID {missingBggId ? '(required)' : ''}</span>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={bggIds[request.id] ?? ''}
                        onChange={event => setBggIds(current => ({ ...current, [request.id]: event.target.value }))}
                        aria-label={`BoardGameGeek ID for ${request.title}`}
                        placeholder="Enter BGG ID"
                      />
                    </label>
                    <div className="mgr-actions">
                      <button type="button" className="ag-small-btn mgr-approve" onClick={() => review(request, 'approve')} disabled={busyId === request.id || !enteredBggId || !/^\d+$/.test(enteredBggId) || Number(enteredBggId) <= 0}>
                        {busyId === request.id ? 'Saving…' : 'Accept'}
                      </button>
                      <button type="button" className="mgr-deny" onClick={() => review(request, 'deny')} disabled={busyId === request.id}>
                        {busyId === request.id ? 'Saving…' : 'Deny'}
                      </button>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </div>
    </main>
  )
}
