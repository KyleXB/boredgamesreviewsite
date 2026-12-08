import { useState, useEffect, useRef } from 'react'
import { Link, useNavigate, useLocation, useSearchParams } from 'react-router'
import { useAuth } from '../context/AuthContext'
import './Header.css'

const CATEGORY_VALUES = ['all', 'board-games', 'expansions', 'publishers', 'genres', 'mechanics', 'themes', 'users']

const CATEGORY_PLACEHOLDERS = {
  'all': 'Search for Board Games...',
  'board-games': 'Search for Board Games...',
  'expansions': 'Search for Expansions...',
  'publishers': 'Search for Publishers...',
  'genres': 'Search for Genres...',
  'mechanics': 'Search for Mechanics...',
  'themes': 'Search for Themes...',
  'users': 'Search for Users...'
}

export default function Header() {
  const { user, isAuthenticated, logout } = useAuth()
  // Moderator tools in the menu are only for moderators and admins
  const isModerator = ['MODERATOR', 'ADMIN'].includes(String(user?.role ?? '').toUpperCase())
  const [category, setCategory] = useState('all')
  const [query, setQuery] = useState('')
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const userMenuRef = useRef(null)

  // On the search page, show the current search in the bar
  // (e.g. after following a link from the home page, or pressing Back)
  useEffect(() => {
    if (location.pathname !== '/search') return
    const urlCategory = searchParams.get('category')
    setCategory(CATEGORY_VALUES.includes(urlCategory) ? urlCategory : 'all')
    setQuery(searchParams.get('q') ?? '')
  }, [location.pathname, searchParams])

  useEffect(() => {
    if (!userMenuOpen) return

    function handlePointerDown(event) {
      if (!userMenuRef.current?.contains(event.target)) {
        setUserMenuOpen(false)
      }
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setUserMenuOpen(false)
      }
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [userMenuOpen])

  useEffect(() => {
    setUserMenuOpen(false)
  }, [location.pathname])

  const handleSearch = (e) => {
    e.preventDefault()
    // Blank search bar: show every game
    if (!query.trim()) {
      navigate('/search')
      return
    }
    // Navigate to search/browse page with query parameters
    navigate(`/search?category=${encodeURIComponent(category)}&q=${encodeURIComponent(query.trim())}`)
  }

  return (
    <header className="site-header">
      {/* Brand / Logo */}
      <div className="header-brand">
        <Link to="/" className="brand-logo" aria-label="Bored Games Home">
          BG
        </Link>
        <span className="brand-divider" aria-hidden="true" />
        <a
          href="https://boardgamegeek.com/"
          className="bgg-logo-link"
          aria-label="Visit BoardGameGeek"
        >
          <img src="/powered-by-bgg.png" alt="BoardGameGeek" className="bgg-logo" />
        </a>
      </div>

      {/* Center/Right Search Bar with Category Dropdown */}
      <form className="header-search-form" onSubmit={handleSearch} role="search">
        <select
          className="search-dropdown"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          aria-label="Filter search by category"
        >
          <option value="all">All</option>
          <option value="board-games">Board Games</option>
          <option value="expansions">Expansions</option>
          <option value="publishers">Publishers</option>
          <option value="genres">Genres</option>
          <option value="mechanics">Mechanics</option>
          <option value="themes">Themes</option>
          <option value="users">Users</option>
        </select>

        <input
          type="text"
          className="search-input"
          placeholder={CATEGORY_PLACEHOLDERS[category] || 'Search for Board Games...'}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search input"
        />
      </form>

      {/* Right Auth Links / User Menu */}
      <div className="header-auth">
        {isAuthenticated && user ? (
          <div className="user-profile-menu" ref={userMenuRef}>
            <button
              type="button"
              className="username-badge"
              onClick={() => setUserMenuOpen((open) => !open)}
              aria-expanded={userMenuOpen}
              aria-haspopup="menu"
            >
              {user.username}
              {user.role && user.role !== 'USER' && (
                <span className="role-tag">{user.role}</span>
              )}
              <span className="user-menu-chevron" aria-hidden="true" />
            </button>

            {userMenuOpen && (
              <div className="user-menu-dropdown" role="menu">
                <Link
                  to="/profile"
                  role="menuitem"
                  onClick={() => setUserMenuOpen(false)}
                >
                  Profile
                </Link>

                <Link
                  to="/request-game"
                  role="menuitem"
                  onClick={() => setUserMenuOpen(false)}
                >
                  Request a game
                </Link>
                {isModerator && (
                  <>
                    <Link
                      to="/moderation/add-game"
                      role="menuitem"
                      onClick={() => setUserMenuOpen(false)}
                    >
                      Enter game
                    </Link>
                    <Link
                      to="/moderation/users"
                      role="menuitem"
                      onClick={() => setUserMenuOpen(false)}
                    >
                      Manage users
                    </Link>
                    <Link
                      to="/moderation/game-requests"
                      role="menuitem"
                      onClick={() => setUserMenuOpen(false)}
                    >
                      Game requests
                    </Link>
                  </>
                )}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setUserMenuOpen(false)
                    logout()
                    navigate('/')
                  }}
                >
                  Log out
                </button>
              </div>
            )}
          </div>
        ) : (
          <>
            <Link to="/register" className="auth-btn">
              Register
            </Link>
            <Link to="/login" className="auth-btn">
              Login
            </Link>
          </>
        )}
          </div>
    </header>
  )
}

