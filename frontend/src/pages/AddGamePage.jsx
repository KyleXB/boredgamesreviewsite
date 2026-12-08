import { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../context/AuthContext'
import './AddGamePage.css'

const API_BASE_URL = 'http://localhost:3001/api'

const EMPTY_FORM = {
  title: '',
  description: '',
  publisher: '',
  yearPublished: '',
  minPlayers: '',
  maxPlayers: '',
  minPlaytime: '',
  maxPlaytime: '',
  minAge: '',
  complexity: '',
  image: '',
  thumbnail: '',
  bggId: '',
  isExpansion: false,
  baseGame: null, // { id, title }
  genres: [],
  mechanics: [],
  themes: []
}



// A text box that collects several names as removable tags.
// Press Enter or comma (or click Add) to add; suggestions come from the existing categories.
function TagInput({ id, label, values, onChange, suggestions }) {
  const [draft, setDraft] = useState('')

  const add = () => {
    const name = draft.trim().replace(/,$/, '')
    if (name && !values.some(v => v.toLowerCase() === name.toLowerCase())) {
      onChange([...values, name])
    }
    setDraft('')
  }

  const remove = (name) => onChange(values.filter(v => v !== name))

  return (
    <div className="ag-field ag-field-wide">
      <label htmlFor={id}>{label}</label>
      <div className="ag-tag-row">
        <input
          id={id}
          list={`${id}-suggestions`}
          value={draft}
          placeholder="Type a name and press Enter"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ',') {
              e.preventDefault()
              add()
            } else if (e.key === 'Backspace' && !draft && values.length) {
              remove(values[values.length - 1])
            }
          }}
          onBlur={() => draft.trim() && add()}
        />
        <button type="button" className="ag-small-btn" onClick={add}>Add</button>
      </div>
      <datalist id={`${id}-suggestions`}>
        {suggestions.map(s => <option key={s} value={s} />)}
      </datalist>
      {values.length > 0 && (
        <div className="ag-tags">
          {values.map(v => (
            <span key={v} className="ag-tag">
              {v}
              <button type="button" onClick={() => remove(v)} aria-label={`Remove ${v}`}>✕</button>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

// Search existing games by title to pick the base game of an expansion
function BaseGamePicker({ value, onChange }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const timer = useRef(null)

  useEffect(() => {
    clearTimeout(timer.current)
    const q = query.trim()
    if (q.length < 2) { setResults([]); return }
    timer.current = setTimeout(async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/games/search?q=${encodeURIComponent(q)}`)
        if (res.ok) setResults(await res.json())
      } catch {
        setResults([])
      }
    }, 250)
    return () => clearTimeout(timer.current)
  }, [query])

  if (value) {
    return (
      <div className="ag-field ag-field-wide">
        <label>Base game</label>
        <div className="ag-tags">
          <span className="ag-tag">
            {value.title}
            <button type="button" onClick={() => onChange(null)} aria-label="Remove base game">✕</button>
          </span>
        </div>
      </div>
    )
  }

  return (
    <div className="ag-field ag-field-wide">
      <label htmlFor="baseGameSearch">Base game (optional)</label>
      <input
        id="baseGameSearch"
        value={query}
        placeholder="Search for the game this expands…"
        onChange={(e) => setQuery(e.target.value)}
        autoComplete="off"
      />
      {results.length > 0 && (
        <ul className="ag-search-results">
          {results.map(game => (
            <li key={game.id}>
              <button
                type="button"
                onClick={() => { onChange({ id: game.id, title: game.title }); setQuery(''); setResults([]) }}
              >
                {game.title}
                {game.yearPublished && <span className="ag-muted"> ({game.yearPublished})</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default function AddGamePage() {
  // Logged-in account from AuthContext; the token is sent to the
  // moderator-only POST /api/games route
  const { user, token } = useAuth()
  // Only moderators and admins may use this page
  const isModerator = Boolean(token) && ['MODERATOR', 'ADMIN'].includes(String(user?.role ?? '').toUpperCase())
  const [form, setForm] = useState(EMPTY_FORM)
  const [suggestions, setSuggestions] = useState({ genres: [], mechanics: [], themes: [] })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [duplicateTitle, setDuplicateTitle] = useState(false)
  const [savedGame, setSavedGame] = useState(null)

  // Existing category names, offered as suggestions
  useEffect(() => {
    if (!isModerator) return
    fetch(`${API_BASE_URL}/games/categories`)
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        if (!data) return
        const names = (list) => (list || []).map(item => item.name)
        setSuggestions({ genres: names(data.genres), mechanics: names(data.mechanics), themes: names(data.themes) })
      })
      .catch(() => {})
  }, [isModerator])

  const set = (field) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value
    setForm(prev => ({ ...prev, [field]: value }))
    setError('')
    setDuplicateTitle(false)
  }

  const setList = (field) => (values) => setForm(prev => ({ ...prev, [field]: values }))

  const submit = async (allowDuplicateTitle = false) => {
    setError('')
    setDuplicateTitle(false)

    if (!form.title.trim()) {
      setError('Title is required.')
      return
    }

    setSaving(true)
    try {
      const { baseGame, ...rest } = form
      const res = await fetch(`${API_BASE_URL}/games`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          ...rest,
          baseGameId: form.isExpansion && baseGame ? baseGame.id : undefined,
          allowDuplicateTitle
        })
      })
      const data = await res.json().catch(() => ({}))

      if (res.ok) {
        setSavedGame(data)
        setForm(EMPTY_FORM)
        window.scrollTo({ top: 0, behavior: 'smooth' })
      } else if (res.status === 401) {
        setError('You need to be logged in as a moderator to add games.')
      } else if (res.status === 403) {
        setError('Only moderators and admins can add games. The preview on the home page only changes what you see, not your account.')
      } else if (data.code === 'DUPLICATE_TITLE') {
        setError(data.error)
        setDuplicateTitle(true)
      } else {
        setError(data.error || 'Could not save the game. Please try again.')
      }
    } catch {
      setError('The server did not respond. Check that the backend is running.')
    } finally {
      setSaving(false)
    }
  }

  // Not logged in, or not a moderator/admin: show only a message, not the form
  if (!isModerator) {
    return (
      <div className="add-game-page">
        <div className="ag-container">
          <div className="ag-notice ag-notice-warning" role="alert">
            Log in as a moderator to access this page.{' '}
            <Link to="/login" state={{ from: '/moderation/add-game' }}>Log in</Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="add-game-page">
      <div className="ag-container">
        <div className="ag-header">
          <h1>Enter game</h1>
          <p className="ag-muted">Add a board game profile to the database by hand. Only the title is required.</p>
        </div>

        {savedGame && (
          <div className="ag-notice ag-notice-success">
            “{savedGame.title}” was added to the database with ID {savedGame.bggId}.{' '}
            <Link to={`/game/${savedGame.id}`}>View game page</Link>
            <button type="button" className="ag-link-btn" onClick={() => setSavedGame(null)}>Enter another game</button>
          </div>
        )}

        <form
          className="ag-form"
          noValidate
          onSubmit={(e) => { e.preventDefault(); submit(false) }}
        >
          <fieldset>
            <legend>Basics</legend>
            <div className="ag-grid">
              <div className="ag-field ag-field-wide">
                <label htmlFor="title">Title *</label>
                <input id="title" value={form.title} onChange={set('title')} maxLength={200} required />
              </div>
              <div className="ag-field">
                <label htmlFor="publisher">Publisher</label>
                <input id="publisher" value={form.publisher} onChange={set('publisher')} maxLength={200} />
              </div>
              <div className="ag-field">
                <label htmlFor="yearPublished">Year published</label>
                <input id="yearPublished" type="number" value={form.yearPublished} onChange={set('yearPublished')} />
              </div>
              <div className="ag-field ag-field-wide">
                <label htmlFor="description">Description</label>
                <textarea id="description" rows={6} value={form.description} onChange={set('description')} />
              </div>
            </div>
          </fieldset>

          <fieldset>
            <legend>Players, time and difficulty</legend>
            <div className="ag-grid">
              <div className="ag-field">
                <label htmlFor="minPlayers">Min players</label>
                <input id="minPlayers" type="number" min="1" value={form.minPlayers} onChange={set('minPlayers')} />
              </div>
              <div className="ag-field">
                <label htmlFor="maxPlayers">Max players</label>
                <input id="maxPlayers" type="number" min="1" value={form.maxPlayers} onChange={set('maxPlayers')} />
              </div>
              <div className="ag-field">
                <label htmlFor="minPlaytime">Min playtime (minutes)</label>
                <input id="minPlaytime" type="number" min="0" value={form.minPlaytime} onChange={set('minPlaytime')} />
              </div>
              <div className="ag-field">
                <label htmlFor="maxPlaytime">Max playtime (minutes)</label>
                <input id="maxPlaytime" type="number" min="0" value={form.maxPlaytime} onChange={set('maxPlaytime')} />
              </div>
              <div className="ag-field">
                <label htmlFor="minAge">Minimum age</label>
                <input id="minAge" type="number" min="0" max="99" value={form.minAge} onChange={set('minAge')} />
              </div>
              <div className="ag-field">
                <label htmlFor="complexity">Complexity (0–5)</label>
                <input id="complexity" type="number" min="0" max="5" step="0.1" value={form.complexity} onChange={set('complexity')} />
              </div>
            </div>
          </fieldset>

          <fieldset>
            <legend>Genres, mechanics and themes</legend>
            <div className="ag-grid">
              <TagInput id="genres" label="Genres" values={form.genres} onChange={setList('genres')} suggestions={suggestions.genres} />
              <TagInput id="mechanics" label="Mechanics" values={form.mechanics} onChange={setList('mechanics')} suggestions={suggestions.mechanics} />
              <TagInput id="themes" label="Themes" values={form.themes} onChange={setList('themes')} suggestions={suggestions.themes} />
            </div>
          </fieldset>

          <fieldset>
            <legend>Images</legend>
            <div className="ag-grid">
              <div className="ag-field ag-field-wide">
                <label htmlFor="image">Image URL</label>
                <input id="image" type="url" placeholder="https://…" value={form.image} onChange={set('image')} />
              </div>
              <div className="ag-field ag-field-wide">
                <label htmlFor="thumbnail">Thumbnail URL (uses the image if left empty)</label>
                <input id="thumbnail" type="url" placeholder="https://…" value={form.thumbnail} onChange={set('thumbnail')} />
              </div>
              {(form.thumbnail || form.image) && (
                <div className="ag-field ag-field-wide">
                  <span className="ag-muted">Preview</span>
                  <img
                    className="ag-image-preview"
                    src={form.thumbnail || form.image}
                    alt=""
                    onError={(e) => { e.target.style.display = 'none' }}
                    onLoad={(e) => { e.target.style.display = '' }}
                  />
                </div>
              )}
            </div>
          </fieldset>

          <fieldset>
            <legend>Other</legend>
            <div className="ag-grid">
              <div className="ag-field">
                <label htmlFor="bggId">BoardGameGeek ID (optional)</label>
                <input
                  id="bggId"
                  type="number"
                  min="1"
                  placeholder="Leave empty for a new ID"
                  value={form.bggId}
                  onChange={set('bggId')}
                />
              </div>
              <div className="ag-field ag-checkbox-field">
                <label>
                  <input type="checkbox" checked={form.isExpansion} onChange={set('isExpansion')} />
                  This is an expansion
                </label>
              </div>
              {form.isExpansion && (
                <BaseGamePicker
                  value={form.baseGame}
                  onChange={(baseGame) => setForm(prev => ({ ...prev, baseGame }))}
                />
              )}
            </div>
          </fieldset>

          {error && (
            <div className="ag-notice ag-notice-error" role="alert">
              {error}
              {duplicateTitle && (
                <button type="button" className="ag-link-btn" onClick={() => submit(true)} disabled={saving}>
                  Save anyway
                </button>
              )}
            </div>
          )}

          <div className="ag-actions">
            <Link to="/" className="ag-secondary-btn">Cancel</Link>
            <button type="submit" className="ag-primary-btn" disabled={saving}>
              {saving ? 'Saving…' : 'Save game'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
