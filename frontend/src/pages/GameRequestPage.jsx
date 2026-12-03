import { useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../context/AuthContext'
import './GameRequestPage.css'

const API_BASE_URL = 'http://localhost:3001/api'

export default function GameRequestPage() {
  const { isAuthenticated, loading, token } = useAuth()
  const [title, setTitle] = useState('')
  const [bggId, setBggId] = useState('')
  const [note, setNote] = useState('')
  const [message, setMessage] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setMessage(null)
    setSubmitting(true)

    try {
      const response = await fetch(`${API_BASE_URL}/game-requests`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: title.trim(),
          bggId: bggId.trim() ? Number(bggId) : null,
          note: note.trim(),
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Could not submit the request.')
      }

      setMessage({ type: 'success', text: 'Game request submitted.' })
      setTitle('')
      setBggId('')
      setNote('')
    } catch (error) {
      setMessage({ type: 'error', text: error.message })
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return <main className="game-request-page">Checking your session…</main>
  }

  if (!isAuthenticated) {
    return (
      <main className="game-request-page">
        <h1>Request a game</h1>
        <p>You need to be logged in to request a game.</p>
        <Link className="game-request-page__login" to="/login">
          Log in
        </Link>
      </main>
    )
  }

  return (
    <main className="game-request-page">
      <h1>Request a game</h1>
      <p className="game-request-page__intro">
        Tell us which board game you’d like added to the catalog.
      </p>

      <form className="game-request-form" onSubmit={handleSubmit}>
        <label>
          <span className="game-request-form__label-row">
                <span>Game Title</span>
            </span>
          <input
            type="text"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            minLength={2}
            maxLength={120}
            required
          />
        </label>

        <label>
            <span className="game-request-form__label-row">
                <span>BoardGameGeek ID</span>
                <span className="game-request-form__optional">(optional)</span>
            </span>
            <input
                type="number"
                value={bggId}
                onChange={(event) => setBggId(event.target.value)}
                min="1"
                step="1"
            />
            </label>

        <label>
            <span className="game-request-form__label-row">
                <span>Note</span>
                <span className="game-request-form__optional">(optional)</span>
            </span>
            <textarea
                value={note}
                onChange={(event) => setNote(event.target.value)}
                maxLength={500}
                rows={4}
            />
            </label>

        <button type="submit" disabled={submitting}>
          {submitting ? 'Submitting…' : 'Submit request'}
        </button>

        {message && (
          <p
            className={`game-request-form__message game-request-form__message--${message.type}`}
            role="status"
          >
            {message.text}
          </p>
        )}
      </form>
    </main>
  )
}