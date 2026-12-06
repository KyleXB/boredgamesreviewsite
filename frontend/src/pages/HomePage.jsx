import { useState, useEffect, useRef, useMemo } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../context/AuthContext'
import { SortOrderIcon, StarRating } from './SharedComponents'
import './HomePage.css'

const API_BASE_URL = 'http://localhost:3001/api'

// Builds a link to the search page with one exact sidebar filter switched on,
// e.g. searchFilterUrl('genre', 'Strategy') -> /search?genre=Strategy
// (SearchPage reads genre / mechanic / theme from the URL and highlights the filter)
const searchFilterUrl = (param, value) => `/search?${param}=${encodeURIComponent(value)}`

export default function HomePage() {
  const { isAuthenticated, user } = useAuth()

  // Actual view from the real login state ('guest' | 'user' | 'moderator').
  // Roles come from the User.role column: "USER", "MODERATOR", "ADMIN".
  const actualRole = (user?.role ?? '').toUpperCase()
  const actualView = !isAuthenticated
    ? 'guest'
    : (actualRole === 'MODERATOR' || actualRole === 'ADMIN') ? 'moderator' : 'user'

  // Independent preview override (null = match the actual login state)
  const [previewView, setPreviewView] = useState(null)
  const currentView = previewView ?? actualView
  const userLoggedIn = currentView !== 'guest'
  const isModeratorView = currentView === 'moderator'

  const VIEW_LABELS = { guest: 'Guest View', user: 'Logged In View', moderator: 'Moderator View' }

  // Independent alphabetical sorting state for each category (starting at 'asc' = A-Z)
  const [genreSort, setGenreSort] = useState('asc')
  const [mechanicSort, setMechanicSort] = useState('asc')
  const [themeSort, setThemeSort] = useState('asc')

  // Live state from backend
  const [popularGames, setPopularGames] = useState([])
  const [recommendedGames, setRecommendedGames] = useState([])
  const [rawGenres, setRawGenres] = useState([])
  const [rawMechanics, setRawMechanics] = useState([])
  const [rawThemes, setRawThemes] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [reloadKey, setReloadKey] = useState(0) // bump to retry loading

  const carouselRef = useRef(null)

  const scrollRecommendations = (direction) => {
    if (carouselRef.current) {
      const scrollAmount = 400
      carouselRef.current.scrollBy({
        left: direction === 'right' ? scrollAmount : -scrollAmount,
        behavior: 'smooth'
      })
    }
  }

  // Fetch live games, categories, and recommendations from the backend database.
  // Each section loads on its own, so one failing request doesn't empty the others.
  useEffect(() => {
    let cancelled = false

    async function getJson(path) {
      const res = await fetch(`${API_BASE_URL}${path}`)
      if (!res.ok) throw new Error(`${path} answered with status ${res.status}`)
      return res.json()
    }

    async function fetchHomeData() {
      setLoading(true)
      setLoadError('')

      const [pop, rec, cat] = await Promise.allSettled([
        getJson('/games/popular'),
        getJson('/recommendations'),
        getJson('/games/categories')
      ])
      if (cancelled) return

      if (pop.status === 'fulfilled') setPopularGames(pop.value)
      if (rec.status === 'fulfilled') setRecommendedGames(rec.value)
      if (cat.status === 'fulfilled') {
        setRawGenres(cat.value.genres || [])
        setRawMechanics(cat.value.mechanics || [])
        setRawThemes(cat.value.themes || [])
      }

      const failed = [pop, rec, cat].filter(r => r.status === 'rejected')
      if (failed.length > 0) {
        failed.forEach(r => console.warn('Could not load home page data:', r.reason))
        // fetch throws a TypeError when the server can't be reached at all
        const serverUnreachable = failed.some(r => r.reason instanceof TypeError)
        setLoadError(
          serverUnreachable
            ? `Couldn't reach the server at ${API_BASE_URL}. Make sure the backend is running (npm start in the backend folder), then press Retry.`
            : 'Part of the home page could not be loaded from the server. Press Retry to try again.'
        )
      }
      setLoading(false)
    }

    fetchHomeData()
    return () => { cancelled = true }
  }, [reloadKey])

  // Sorted items based on current sort direction (asc: A-Z, desc: Z-A)
  const sortedGenres = useMemo(() => {
    return [...rawGenres].sort((a, b) => 
      genreSort === 'asc' 
        ? a.name.localeCompare(b.name) 
        : b.name.localeCompare(a.name)
    )
  }, [rawGenres, genreSort])

  const sortedMechanics = useMemo(() => {
    return [...rawMechanics].sort((a, b) => 
      mechanicSort === 'asc' 
        ? a.name.localeCompare(b.name) 
        : b.name.localeCompare(a.name)
    )
  }, [rawMechanics, mechanicSort])

  const sortedThemes = useMemo(() => {
    return [...rawThemes].sort((a, b) => 
      themeSort === 'asc' 
        ? a.name.localeCompare(b.name) 
        : b.name.localeCompare(a.name)
    )
  }, [rawThemes, themeSort])

  return (
    <div className="home-container">
      {/* Dev toggles to preview guest, logged-in and moderator views */}
      <div className="auth-status-bar">
        <span>Preview Mode: <strong>{VIEW_LABELS[currentView]}</strong></span>
        <div className="auth-toggle-group" style={{ display: 'flex', gap: '8px' }}>
          <button 
            type="button" 
            onClick={() => setPreviewView(userLoggedIn ? 'guest' : 'user')}
            className="auth-toggle-btn"
          >
            Switch to {userLoggedIn ? 'Guest View' : 'Logged In View'}
          </button>
          <button 
            type="button" 
            onClick={() => setPreviewView(isModeratorView ? 'user' : 'moderator')}
            className="auth-toggle-btn"
          >
            {isModeratorView ? 'Exit Moderator View' : 'Switch to Moderator View'}
          </button>
          {/* Moderator tool: manually add a game profile to the database */}
          {isModeratorView && (
            <Link to="/moderation/add-game" className="auth-toggle-btn">
              Enter game
            </Link>
          )}
          {/* Moderator tool: ban or unban accounts */}
          {isModeratorView && (
            <Link to="/moderation/users" className="auth-toggle-btn">
              Manage users
            </Link>
          )}
        </div>
      </div>

      {/* Shown when the backend can't be reached or a request fails */}
      {loadError && (
        <div className="home-load-error" role="alert">
          <span>{loadError}</span>
          <button
            type="button"
            className="auth-toggle-btn"
            onClick={() => setReloadKey(k => k + 1)}
            disabled={loading}
          >
            {loading ? 'Loading…' : 'Retry'}
          </button>
        </div>
      )}

      <div className="home-layout">
        {/* Left Column: Popular This Week */}
        <aside className="sidebar-popular">
          <div className="section-header sidebar-header">
            <h2>Popular This Week</h2>
          </div>

          <div className="popular-list">
            {loading && popularGames.length === 0 && (
              <p className="home-loading">Loading games…</p>
            )}
            {popularGames.map((game, index) => {
              const splashStyle = game.image
                ? {
                    backgroundImage: `linear-gradient(to right, rgba(15, 23, 42, 0.90) 0%, rgba(26, 34, 52, 0.72) 100%), url("${game.image}")`
                  }
                : {}

              return (
                <div key={game.id} className="popular-item-card">
                  {/* Whole block click navigates to game page with splash background */}
                  <Link 
                    to={`/game/${game.id}`} 
                    className="popular-main-link" 
                    style={splashStyle}
                    aria-label={`View ${game.title} game page`}
                  >
                    <div className="popular-main-info">
                      <span className="popular-name">
                        <span className="popular-rank">#{index + 1}</span> {game.title}
                      </span>

                      {/* Display two biggest tags for top 3 games as requested */}
                      {index < 3 && game.tags && game.tags.length > 0 && (
                        <div className="popular-tags">
                          {game.tags.slice(0, 2).map(tag => (
                            <span key={tag} className="tag-badge">{tag}</span>
                          ))}
                        </div>
                      )}
                    </div>
                  </Link>

                  {/* Distinct review bubble clickable to the game's reviews (keeps original color) */}
                  <Link 
                    to={`/game/${game.id}#reviews`} 
                    className="popular-rating-bubble" 
                    title={`View reviews for ${game.title} (${(parseFloat(game.rating) || 0).toFixed(1)} stars)`}
                    aria-label={`View reviews for ${game.title}`}
                  >
                    <StarRating rating={game.rating} />
                    <span className="rating-score-text">{(parseFloat(game.rating) || 0).toFixed(1)}</span>
                  </Link>
                </div>
              )
            })}
          </div>
        </aside>

        {/* Right Main Content Area */}
        <section className="main-content-column">
          {/* Top Section: Your Board Game Recommendations */}
          <div className="recommendations-box">
            <div className="section-header rec-header">
              <div className="header-title-with-info">
                <h2>Your Board Game Recommendations</h2>
                <span 
                  className="info-bubble" 
                  title="Personalized recommendations based on games you have played, rated, or added to your collection."
                >
                  ?
                </span>
              </div>
              {userLoggedIn && (
                <span className="rec-subtitle">Curated from your play history and preferred mechanics</span>
              )}
            </div>

            {userLoggedIn ? (
              <div className="carousel-wrapper">
                <button 
                  type="button" 
                  className="carousel-btn left-arrow" 
                  onClick={() => scrollRecommendations('left')}
                  aria-label="Previous recommendations"
                >
                  &#8592;
                </button>

                <div className="recommendations-carousel" ref={carouselRef}>
                  {recommendedGames.map((game) => (
                    <Link to={`/game/${game.id}`} key={game.id} className="rec-card">
                      <div className="rec-image-box">
                        <img 
                          src={game.image} 
                          alt={game.title} 
                          loading="lazy" 
                          onError={(e) => {
                            e.target.style.display = 'none'
                          }} 
                        />
                      </div>
                      <div className="rec-info">
                        <h3 className="rec-title">{game.title}</h3>
                        {game.year && <span className="rec-year">{game.year}</span>}
                      </div>
                    </Link>
                  ))}
                </div>

                <button 
                  type="button" 
                  className="carousel-btn right-arrow" 
                  onClick={() => scrollRecommendations('right')}
                  aria-label="Next recommendations"
                >
                  &#8594;
                </button>
              </div>
            ) : (
              /* Not logged in placeholder */
              <div className="logged-out-rec-placeholder">
                <div className="placeholder-icon">🎲</div>
                <h3>Sign in for personalized recommendations</h3>
                <p>
                  Create an account or log in to receive recommendations tailored to your favorite genres, player counts, and mechanics.
                </p>
                <div className="placeholder-buttons">
                  <Link to="/register" className="rec-auth-btn register">Create Account</Link>
                  <Link to="/login" className="rec-auth-btn login">Log In</Link>
                </div>
              </div>
            )}
          </div>

          {/* Bottom Section: Categories Breakdown (Genres, Mechanics, Themes) */}
          <div className="categories-section">
            {/* Genres Column */}
            <div className="category-block">
              <div className="category-header">
                <h3>Genres</h3>
                <button
                  type="button"
                  className="sort-toggle-btn"
                  onClick={() => setGenreSort(prev => prev === 'asc' ? 'desc' : 'asc')}
                  title={`Sort alphabetically: currently ${genreSort === 'asc' ? 'A to Z' : 'Z to A'} (click to change)`}
                  aria-label={`Sort genres ${genreSort === 'asc' ? 'Z to A' : 'A to Z'}`}
                >
                  <SortOrderIcon direction={genreSort} />
                </button>
              </div>
              <div className="category-scrollable-list">
                <ul>
                  {sortedGenres.map(item => (
                    <li key={item.name}>
                      <Link to={searchFilterUrl('genre', item.name)}>
                        <span className="cat-name">{item.name}</span>
                        <span className="cat-count">({item.count})</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Mechanics Column */}
            <div className="category-block">
              <div className="category-header">
                <h3>Mechanics</h3>
                <button
                  type="button"
                  className="sort-toggle-btn"
                  onClick={() => setMechanicSort(prev => prev === 'asc' ? 'desc' : 'asc')}
                  title={`Sort alphabetically: currently ${mechanicSort === 'asc' ? 'A to Z' : 'Z to A'} (click to change)`}
                  aria-label={`Sort mechanics ${mechanicSort === 'asc' ? 'Z to A' : 'A to Z'}`}
                >
                  <SortOrderIcon direction={mechanicSort} />
                </button>
              </div>
              <div className="category-scrollable-list">
                <ul>
                  {sortedMechanics.map(item => (
                    <li key={item.name}>
                      <Link to={searchFilterUrl('mechanic', item.name)}>
                        <span className="cat-name">{item.name}</span>
                        <span className="cat-count">({item.count})</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Themes Column */}
            <div className="category-block">
              <div className="category-header">
                <h3>Themes</h3>
                <button
                  type="button"
                  className="sort-toggle-btn"
                  onClick={() => setThemeSort(prev => prev === 'asc' ? 'desc' : 'asc')}
                  title={`Sort alphabetically: currently ${themeSort === 'asc' ? 'A to Z' : 'Z to A'} (click to change)`}
                  aria-label={`Sort themes ${themeSort === 'asc' ? 'Z to A' : 'A to Z'}`}
                >
                  <SortOrderIcon direction={themeSort} />
                </button>
              </div>
              <div className="category-scrollable-list">
                <ul>
                  {sortedThemes.map(item => (
                    <li key={item.name}>
                      <Link to={searchFilterUrl('theme', item.name)}>
                        <span className="cat-name">{item.name}</span>
                        <span className="cat-count">({item.count})</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
