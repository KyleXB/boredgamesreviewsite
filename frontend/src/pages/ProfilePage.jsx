import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '../context/AuthContext'
import { StarRating } from './SharedComponents'
import './ProfilePage.css'

const API_BASE_URL = 'http://localhost:3001/api'

const STATUS_TABS = [
  { key: 'ALL', label: 'All Games' },
  { key: 'WISHLIST', label: 'Interested' },
  { key: 'PLAYED', label: 'Played' },
  { key: 'OWNED', label: 'Owned' }
]

const GAMES_PER_PAGE = 5
const RATINGS_PER_PAGE = 5

function ProfilePagination({ currentPage, pageCount, onPageChange, label }) {
  if (pageCount <= 1) return null

  return (
    <nav className="profile-pagination" aria-label={`${label} pages`}>
      <button
        type="button"
        className="profile-pagination__button"
        onClick={() => onPageChange(currentPage - 1)}
        disabled={currentPage === 1}
      >
        Previous
      </button>

      {Array.from({ length: pageCount }, (_, index) => index + 1).map((page) => (
        <button
          key={page}
          type="button"
          className="profile-pagination__button"
          aria-current={currentPage === page ? 'page' : undefined}
          onClick={() => onPageChange(page)}
        >
          {page}
        </button>
      ))}

      <button
        type="button"
        className="profile-pagination__button"
        onClick={() => onPageChange(currentPage + 1)}
        disabled={currentPage === pageCount}
      >
        Next
      </button>
    </nav>
  )
}


export default function ProfilePage() {
  const { user, token, isAuthenticated, logout } = useAuth()
  const navigate = useNavigate()

  const [statuses, setStatuses] = useState([])
  const [activeTab, setActiveTab] = useState('ALL')
  const [loadingStatuses, setLoadingStatuses] = useState(true)
  const [statusError, setStatusError] = useState('')

  const [reviews, setReviews] = useState([])
  const [loadingReviews, setLoadingReviews] = useState(true)
  const [reviewsError, setReviewsError] = useState('')

  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  const [currentGamePage, setCurrentGamePage] = useState(1)
  const [currentRatingPage, setCurrentRatingPage] = useState(1)

  useEffect(() => {
    if (!isAuthenticated || !token) {
      setLoadingStatuses(false)
      setLoadingReviews(false)
      return
    }

    const fetchProfileData = async () => {
      setLoadingStatuses(true)
      setLoadingReviews(true)
      setStatusError('')
      setReviewsError('')
      try {
        const [statusRes, reviewsRes] = await Promise.all([
          fetch(`${API_BASE_URL}/accounts/me/statuses`, {
            headers: { Authorization: `Bearer ${token}` }
          }),
          fetch(`${API_BASE_URL}/accounts/me/reviews`, {
            headers: { Authorization: `Bearer ${token}` }
          })
        ])

        const statusData = await statusRes.json()
        if (!statusRes.ok) throw new Error(statusData.error || 'Failed to load game statuses.')
        setStatuses(Array.isArray(statusData) ? statusData : [])

        const reviewsData = await reviewsRes.json()
        if (!reviewsRes.ok) throw new Error(reviewsData.error || 'Failed to load reviews.')
        setReviews(Array.isArray(reviewsData) ? reviewsData : [])
      } catch (err) {
        setStatusError(err.message)
        setReviewsError(err.message)
      } finally {
        setLoadingStatuses(false)
        setLoadingReviews(false)
      }
    }

    fetchProfileData()
  }, [isAuthenticated, token])

  const handleToggleStatus = async (gameId, status) => {
    if (status === 'PLAYED' && reviewedGameIds.has(gameId)) return
    const hasStatus = statuses.some((s) => s.gameId === gameId && s.status === status)
    try {
      if (hasStatus) {
        const res = await fetch(`${API_BASE_URL}/accounts/me/statuses/${gameId}?status=${status}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` }
        })
        if (!res.ok) {
          const data = await res.json()
          throw new Error(data.error || 'Failed to remove status.')
        }
        setStatuses((prev) =>
          prev.filter((item) => !(item.gameId === gameId && item.status === status))
        )
      } else {
        const res = await fetch(`${API_BASE_URL}/accounts/me/statuses/${gameId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({ status })
        })
        const created = await res.json()
        if (!res.ok) throw new Error(created.error || 'Failed to set status.')
        setStatuses((prev) => [...prev, created])
      }
    } catch (err) {
      setStatusError(err.message)
    }
  }

  const handleRemoveStatus = async (gameId, status) => {
    try {
      const res = await fetch(`${API_BASE_URL}/accounts/me/statuses/${gameId}?status=${status}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'Failed to remove status.')
      }
      setStatuses((prev) =>
        prev.filter((item) => !(item.gameId === gameId && item.status === status))
      )
    } catch (err) {
      setStatusError(err.message)
    }
  }

  const handleDeleteAccount = async () => {
    setDeleting(true)
    setDeleteError('')
    try {
      const res = await fetch(`${API_BASE_URL}/accounts/me`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to delete account.')
      logout()
      navigate('/')
    } catch (err) {
      setDeleteError(err.message)
      setDeleting(false)
    }
  }

  if (!isAuthenticated || !user) {
    return (
      <main className="profile-page">
        <div className="profile-section">
          <h1>Profile</h1>
          <p className="profile-muted">Please log in to view and manage your profile.</p>
          <Link to="/login" className="profile-btn">
            Go to Login
          </Link>
        </div>
      </main>
    )
  }

  const reviewedGameIds = new Set(reviews.map((r) => r.gameId))

  const uniqueAllGames = Array.from(
    new Map(statuses.map((item) => [item.gameId, item])).values()
  )

  const filteredStatuses =
    activeTab === 'ALL'
      ? uniqueAllGames
      : statuses.filter((item) => item.status === activeTab)
  
  const gamePageCount = Math.ceil(filteredStatuses.length / GAMES_PER_PAGE)
  const safeGamePage = Math.min(currentGamePage, gamePageCount || 1)
  const paginatedStatuses = filteredStatuses.slice(
    (safeGamePage - 1) * GAMES_PER_PAGE,
    safeGamePage * GAMES_PER_PAGE
  )

  const ratingPageCount = Math.ceil(reviews.length / RATINGS_PER_PAGE)
  const safeRatingPage = Math.min(currentRatingPage, ratingPageCount || 1)
  const paginatedReviews = reviews.slice(
    (safeRatingPage - 1) * RATINGS_PER_PAGE,
    safeRatingPage * RATINGS_PER_PAGE
  )

  return (
    <main className="profile-page">
      <div className="profile-header">
        <h1>{user.username}</h1>
        <p className="profile-muted">{user.email}</p>
      </div>

      <div className="profile-layout">
        <div className="profile-left">
          {/* Game Statuses Context Area */}
          <section className="profile-section" aria-label="Game Statuses">
            <div className="profile-section-header">
              <h2>My Games</h2>
            </div>

            <div className="status-tabs" role="tablist" aria-label="Filter games by status">
              {STATUS_TABS.map((tab) => {
                const count =
                  tab.key === 'ALL'
                    ? uniqueAllGames.length
                    : statuses.filter((s) => s.status === tab.key).length
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === tab.key}
                    className={`status-tab ${activeTab === tab.key ? 'active' : ''}`}
                    onClick={() => {
                      setActiveTab(tab.key)
                      setCurrentGamePage(1)
                    }}
                  >
                    {tab.label} ({count})
                  </button>
                )
              })}
            </div>

            {statusError && <p className="profile-error">{statusError}</p>}

            {loadingStatuses ? (
              <p className="profile-muted">Loading your games...</p>
            ) : filteredStatuses.length === 0 ? (
              <p className="profile-muted">No games in this category yet.</p>
            ) : (
              <>
                <div className="status-game-list">
                  {paginatedStatuses.map((item) => (
                    <div key={`${item.gameId}-${item.status}`} className="status-game-card">
                      <Link to={`/game/${item.gameId}`} className="status-game-link">
                        {(item.game?.thumbnail || item.game?.image) && (
                          <img
                            src={item.game.thumbnail || item.game.image}
                            alt={item.game.title}
                            className="status-game-thumb"
                          />
                        )}
                        <div className="status-game-info">
                          <span className="status-game-title">{item.game?.title || 'Unknown Game'}</span>
                          {item.game?.yearPublished && (
                            <span className="status-game-year">{item.game.yearPublished}</span>
                          )}
                        </div>
                      </Link>

                      <div className="status-game-actions">
                        {activeTab === 'ALL' ? (
                          <div className="status-ipo-group" role="group" aria-label={`Statuses for ${item.game?.title}`}>
                            {[
                              { key: 'WISHLIST', short: 'I', label: 'Interested' },
                              { key: 'PLAYED', short: 'P', label: 'Played' },
                              { key: 'OWNED', short: 'O', label: 'Owned' }
                            ].map(({ key, short, label }) => {
                              const isReviewed = reviewedGameIds.has(item.gameId)
                              const isPlayedLocked = key === 'PLAYED' && isReviewed
                              const isActive =
                                statuses.some((s) => s.gameId === item.gameId && s.status === key) ||
                                (key === 'PLAYED' && isReviewed)

                              return (
                                <button
                                  key={key}
                                  type="button"
                                  className={`status-ipo-btn ${isActive ? 'active' : ''} ${isPlayedLocked ? 'locked' : ''}`}
                                  disabled={isPlayedLocked}
                                  aria-pressed={isActive}
                                  aria-label={label}
                                  title={
                                    isPlayedLocked
                                      ? 'Delete your review before removing from Played.'
                                      : label
                                  }
                                  onClick={() => handleToggleStatus(item.gameId, key)}
                                >
                                  {short}
                                </button>
                              )
                            })}
                          </div>
                        ) : (
                          !item.isFromReview && !(item.status === 'PLAYED' && reviewedGameIds.has(item.gameId)) && (
                            <button
                              type="button"
                              className="status-remove-btn"
                              onClick={() => handleRemoveStatus(item.gameId, item.status)}
                              title="Remove from this list"
                            >
                              Remove
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                <ProfilePagination
                  currentPage={safeGamePage}
                  pageCount={gamePageCount}
                  onPageChange={setCurrentGamePage}
                  label="My games"
                />
              </>
            )}
          </section>

          {/* Account Deletion Context Area */}
          <section className="profile-section danger-zone" aria-label="Account Settings">
            <h2>Delete Account</h2>
            <p className="profile-muted">
              Permanently delete your account, along with all reviews, comments, and game statuses.
            </p>

            {deleteError && <p className="profile-error">{deleteError}</p>}

            {!confirmDelete ? (
              <button
                type="button"
                className="danger-btn"
                onClick={() => setConfirmDelete(true)}
              >
                Delete Account
              </button>
            ) : (
              <div className="delete-confirm-box">
                <p className="delete-confirm-text">
                  Are you sure? This action cannot be undone.
                </p>
                <div className="delete-confirm-actions">
                  <button
                    type="button"
                    className="danger-btn"
                    onClick={handleDeleteAccount}
                    disabled={deleting}
                  >
                    {deleting ? 'Deleting...' : 'Confirm Delete'}
                  </button>
                  <button
                    type="button"
                    className="profile-btn-secondary"
                    onClick={() => setConfirmDelete(false)}
                    disabled={deleting}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Ratings & Reviews */}
        <aside className="profile-right">
          <section className="profile-section profile-reviews-panel" aria-label="My Ratings and Reviews">
            <h2>My Ratings &amp; Reviews ({reviews.length})</h2>

            {reviewsError && <p className="profile-error">{reviewsError}</p>}

            {loadingReviews ? (
              <p className="profile-muted">Loading your ratings...</p>
            ) : reviews.length === 0 ? (
              <p className="profile-muted">You haven&apos;t rated or reviewed any games yet.</p>
            ) : (
              <>
                <div className="profile-reviews-list">
                  {paginatedReviews.map((review) => (
                    <div key={review.id} className="profile-review-card">
                      <div className="profile-review-header">
                        <Link to={`/game/${review.gameId}#reviews`} className="profile-review-game">
                          {review.game?.title || 'Unknown Game'}
                        </Link>
                        <div className="profile-review-rating">
                          <StarRating rating={review.rating} />
                          <span className="profile-review-score">{Number(review.rating).toFixed(1)}</span>
                        </div>
                      </div>
                      {review.content && (
                        <p className="profile-review-content">{review.content}</p>
                      )}
                    </div>
                  ))}
                </div>
                <ProfilePagination
                  currentPage={safeRatingPage}
                  pageCount={ratingPageCount}
                  onPageChange={setCurrentRatingPage}
                  label="My ratings"
                />
              </>
            )}
          </section>
        </aside>
      </div>
    </main>
  )
}
