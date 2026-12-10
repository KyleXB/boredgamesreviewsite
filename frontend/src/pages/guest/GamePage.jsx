import { Link, useParams, useLocation } from 'react-router'
import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { NotFoundPage } from '../shared/AccessPages'
import './GamePage.css'

const API_BASE_URL = 'http://localhost:3001/api'

const REVIEWS_PER_PAGE = 5

function formatRange(min, max, unit) {
  if (min == null && max == null) return 'Not available'
  if (min == null) return `Up to ${max} ${unit}`
  if (max == null) return `${min}+ ${unit}`
  if (min === max) return `${min} ${unit}`
  return `${min}–${max} ${unit}`
}

function RatingStars({ rating, className = '' }) {
  const value = Number(rating) || 0
  return (
    <span className={`rating-stars ${className}`} aria-hidden="true">
      {[1, 2, 3, 4, 5].map((star) => {
        const fill = Math.max(0, Math.min(1, value - star + 1)) * 100

        return (
          <span className="rating-stars__star" key={star}>
            <span className="rating-stars__empty">★</span>
            <span
              className="rating-stars__fill"
              style={{ width: `${fill}%` }}
            >
              ★
            </span>
          </span>
        )
      })}
    </span>
  )
}

export default function GamePage() {
  const { gameId } = useParams()
  const [game, setGame] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [isReviewOpen, setIsReviewOpen] = useState(false)
  const [reviewRating, setReviewRating] = useState(0)
  const [hoveredRating, setHoveredRating] = useState(0)
  const [reviewText, setReviewText] = useState('')
  const reviewOpenerRef = useRef(null)
  const reviewDialogRef = useRef(null)
  const reviewCloseButtonRef = useRef(null)
  const { user, token } = useAuth()
  const isLoggedIn = Boolean(user && token)
  const [isSavingReview, setIsSavingReview] = useState(false)
  const [gameStatuses, setGameStatuses] = useState([])

  const location = useLocation()
  const reviewsRef = useRef(null)

  useEffect(() => {
    if (!isLoggedIn || !game?.id) {
      setGameStatuses([])
      return
    }
    fetch('http://localhost:3001/api/accounts/me/statuses', {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then((res) => (res.ok ? res.json() : []))
      .then((list) => {
        if (Array.isArray(list)) {
          const matching = list
            .filter((item) => item.gameId === game.id)
            .map((item) => item.status)
          setGameStatuses(matching)
        }
      })
      .catch(() => {})
  }, [isLoggedIn, token, game?.id])

  const [reviewError, setReviewError] = useState('')
  const [reviewSort, setReviewSort] = useState('date')
  const [currentReviewPage, setCurrentReviewPage] = useState(1)
  const [isDeletingReview, setIsDeletingReview] = useState(false)

  // Moderators and admins can remove any review or rating
  const isModerator = ['MODERATOR', 'ADMIN'].includes(
    String(user?.role ?? '').toUpperCase()
  )
  const [moderatingId, setModeratingId] = useState(null)
  const [moderationError, setModerationError] = useState('')
  const currentReview = game?.reviews?.find(
    (review) => review.userId === user?.id
  )
  const hasReviewed = Boolean(currentReview)
  const reviews = game?.reviews ?? []
  const averageRating = reviews.length
    ? reviews.reduce((total, review) => total + review.rating, 0) / reviews.length
    : null
  const userRating = currentReview?.rating ?? 0

  const getRatingAtPointer = (event, star) => {
    const rect = event.currentTarget.getBoundingClientRect()
    return event.clientX < rect.left + rect.width / 2 ? star - 0.5 : star
  }
  const displayedRating = hoveredRating || reviewRating

  const writtenReviews = reviews.filter((review) => review.content?.trim())
  // Star ratings without text (not shown in the review list; moderators see them separately)
  const ratingOnlyReviews = reviews
    .filter((review) => !review.content?.trim())
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())

  const sortedWrittenReviews = [...writtenReviews].sort((a, b) => {
    if (reviewSort === 'score') {
      return (
        Number(b.rating) - Number(a.rating) ||
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )
    }
    // Default: newest first
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  })

  const reviewPageCount = Math.ceil(
    sortedWrittenReviews.length / REVIEWS_PER_PAGE
  )
  const currentPage = Math.min(currentReviewPage, reviewPageCount || 1)
  const paginatedReviews = sortedWrittenReviews.slice(
    (currentPage - 1) * REVIEWS_PER_PAGE,
    currentPage * REVIEWS_PER_PAGE
  )

  useEffect(() => {
    if (loading || error || location.hash !== '#reviews') return

    const frame = window.requestAnimationFrame(() => {
      reviewsRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      })
    })

    return () => window.cancelAnimationFrame(frame)
  }, [gameId, loading, error, location.hash])


  useEffect(() => {
    const controller = new AbortController()

    async function loadGame() {
      setLoading(true)
      setError('')

      try {
        const response = await fetch(
          `${API_BASE_URL}/games/${encodeURIComponent(gameId)}`,
          { signal: controller.signal }
        )
        if (!response.ok) {
          throw new Error(
            response.status === 404 ? 'Game not found.' : 'Could not load game.'
          )
        }
        setGame(await response.json())
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError(err.message)
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    loadGame()
    return () => controller.abort()
  }, [gameId])

  useEffect(() => {
    if (!isReviewOpen) return

    reviewCloseButtonRef.current?.focus()

    function handleDialogKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault()
        setIsReviewOpen(false)
        return
      }

      if (event.key !== 'Tab') return

      const focusableElements = Array.from(
        reviewDialogRef.current?.querySelectorAll(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        ) ?? []
      ).filter((element) => element.getClientRects().length > 0)

      if (focusableElements.length === 0) {
        event.preventDefault()
        reviewDialogRef.current?.focus()
        return
      }

      const firstElement = focusableElements[0]
      const lastElement = focusableElements[focusableElements.length - 1]
      const focusIsInsideDialog = reviewDialogRef.current?.contains(document.activeElement)

      if (event.shiftKey && (!focusIsInsideDialog || document.activeElement === firstElement)) {
        event.preventDefault()
        lastElement.focus()
      } else if (!event.shiftKey && (!focusIsInsideDialog || document.activeElement === lastElement)) {
        event.preventDefault()
        firstElement.focus()
      }
    }

    document.addEventListener('keydown', handleDialogKeyDown)

    return () => {
      document.removeEventListener('keydown', handleDialogKeyDown)
      if (reviewOpenerRef.current?.isConnected) {
        reviewOpenerRef.current.focus()
      }
    }
  }, [isReviewOpen])

  useEffect(() => {
    if (!isReviewOpen) return

    let touchStartY = 0

    function canScrollInsideModal(target, deltaY) {
      if (!(target instanceof Element)) return false

      const modal = target.closest('.review-modal')
      if (!modal) return false

      let element = target

      while (element && modal.contains(element)) {
        const overflowY = window.getComputedStyle(element).overflowY
        const isScrollable =
          (overflowY === 'auto' || overflowY === 'scroll') &&
          element.scrollHeight > element.clientHeight

        if (isScrollable) {
          const canScrollDown =
            deltaY > 0 &&
            element.scrollTop + element.clientHeight < element.scrollHeight
          const canScrollUp = deltaY < 0 && element.scrollTop > 0

          if (canScrollDown || canScrollUp) return true
        }

        if (element === modal) break
        element = element.parentElement
      }

      return false
    }

    function handleTouchStart(event) {
      touchStartY = event.touches[0]?.clientY ?? 0
    }

    function preventPageScroll(event) {
      const deltaY =
        event.type === 'wheel'
          ? event.deltaY
          : touchStartY - (event.touches[0]?.clientY ?? touchStartY)

      if (!canScrollInsideModal(event.target, deltaY)) {
        event.preventDefault()
      }
    }

    const options = { capture: true, passive: false }

    document.addEventListener('wheel', preventPageScroll, options)
    document.addEventListener('touchstart', handleTouchStart, {
      capture: true,
      passive: true,
    })
    document.addEventListener('touchmove', preventPageScroll, options)

    return () => {
      document.removeEventListener('wheel', preventPageScroll, options)
      document.removeEventListener('touchstart', handleTouchStart, true)
      document.removeEventListener('touchmove', preventPageScroll, options)
    }
  }, [isReviewOpen])

  useEffect(() => {
    setIsReviewOpen(false)
    setReviewRating(0)
    setReviewText('')
    setHoveredRating(0)
    setReviewError('')
    setCurrentReviewPage(1)
  }, [gameId])

  if (loading) return <main className="game-page">Loading game…</main>
  if (error === 'Game not found.') return <NotFoundPage />
  if (error) return <main className="game-page">{error}</main>

  function openReviewModal(event) {
    reviewOpenerRef.current = event.currentTarget
    setReviewRating(currentReview?.rating ?? 0)
    setReviewText(currentReview?.content ?? '')
    setHoveredRating(0)
    setReviewError('')
    setIsReviewOpen(true)
  }

  async function handleSaveReview() {
    if (!token || !user) {
      setReviewError('Please log in to save a review.')
      return
    }

    if (!reviewRating) {
      setReviewError('Please choose a star rating.')
      return
    }

    setIsSavingReview(true)
    setReviewError('')

    try {
      const response = await fetch(`${API_BASE_URL}/reviews`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          gameId,
          rating: reviewRating,
          content: reviewText,
        }),
      })

      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        throw new Error(data.error || 'Could not save your review.')
      }

      setGame((currentGame) => ({
        ...currentGame,
        reviews: [
          ...(currentGame.reviews || []).filter(
            (review) => review.userId !== user.id
          ),
          data.review,
        ],
      }))

      setIsReviewOpen(false)
    } catch (error) {
      setReviewError(error.message)
    } finally {
      setIsSavingReview(false)
    }
  }

  // Moderator action: remove any review completely, or only its text
  async function handleModeratorRemove(review, textOnly) {
    if (!token || !isModerator) return

    const author = review.user?.username || 'this user'
    const question = textOnly
      ? `Remove the text of ${author}'s review? Their ${Number(review.rating).toFixed(1)}-star rating stays.`
      : `Remove ${author}'s review and rating completely? This can't be undone.`
    if (!window.confirm(question)) return

    setModeratingId(review.id)
    setModerationError('')

    try {
      const response = await fetch(
        `${API_BASE_URL}/reviews/by-id/${encodeURIComponent(review.id)}${textOnly ? '/text' : ''}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        }
      )
      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        throw new Error(
          response.status === 403
            ? 'Only moderators and admins can remove reviews.'
            : data.error || 'Could not remove the review.'
        )
      }

      setGame((currentGame) => ({
        ...currentGame,
        reviews: textOnly
          ? (currentGame.reviews || []).map((r) =>
              r.id === review.id ? { ...r, content: null } : r
            )
          : (currentGame.reviews || []).filter((r) => r.id !== review.id),
      }))
    } catch (error) {
      setModerationError(error.message)
    } finally {
      setModeratingId(null)
    }
  }

  // Moderator action: ban the author of a review (account is kept, can't log in)
  async function handleBanAuthor(review) {
    if (!token || !isModerator) return

    const author = review.user?.username || 'this user'
    if (
      !window.confirm(
        `Ban ${author}? They won't be able to log in, and their e-mail can't be used for a new account. Their reviews stay until you remove them.`
      )
    ) return

    setModeratingId(review.id)
    setModerationError('')

    try {
      const response = await fetch(
        `${API_BASE_URL}/moderation/users/${encodeURIComponent(review.userId)}/ban`,
        { method: 'POST', headers: { Authorization: `Bearer ${token}` } }
      )
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.error || 'Could not ban this user.')

      setModerationError('')
      window.alert(data.message || `${author} has been banned.`)
    } catch (error) {
      setModerationError(error.message)
    } finally {
      setModeratingId(null)
    }
  }

  async function handleDeleteReview() {
    if (!token || !user || !hasReviewed) return

    if (!window.confirm('Delete your review for this game?')) return

    setIsDeletingReview(true)
    setReviewError('')

    try {
      const response = await fetch(
        `${API_BASE_URL}/reviews/${encodeURIComponent(gameId)}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      )

      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        throw new Error(data.error || 'Could not delete your review.')
      }

      setGame((currentGame) => ({
        ...currentGame,
        reviews: (currentGame.reviews || []).filter(
          (review) => review.userId !== user.id
        ),
      }))

      setReviewRating(0)
      setReviewText('')
      setIsReviewOpen(false)
    } catch (error) {
      setReviewError(error.message)
    } finally {
      setIsDeletingReview(false)
    }
  }

  return (
    <main className="game-page">
      <div className='game-page__media'>
        <div className="game-gallery">
          <div className="game-image">
            {game.image || game.thumbnail ? (
              <img
                className="game-image__card"
                src={game.image || game.thumbnail}
                alt={game.title}
              />
            ) : (
              <div className="game-image__card game-image__placeholder">
                No image available
              </div>
            )}
          </div>
        </div>

        <div className="game-ratings">
          <div className="game-ratings__left">
            <div>
              <span>Your rating</span>
              <div
                className="game-stars"
                aria-label={
                  userRating
                    ? `Your rating: ${userRating} out of 5`
                    : 'Your rating: not rated'
                }
              >
                <RatingStars rating={userRating} />
                <strong>{userRating ? `${userRating.toFixed(1)}/5` : '—/5'}</strong>
              </div>
            </div>

            <div
              className="game-page__review-button-wrap"
              tabIndex={isLoggedIn ? undefined : 0}
              aria-describedby={!isLoggedIn ? 'review-login-tooltip' : undefined}
            >
              <button
                type="button"
                className="game-page__review-button"
                onClick={openReviewModal}
                disabled={!isLoggedIn}
              >
                {hasReviewed ? 'Edit your review' : 'Write a review'}
              </button>

              {!isLoggedIn && (
                <span
                  className="game-page__review-tooltip"
                  id="review-login-tooltip"
                  role="tooltip"
                >
                  Please log in to save a review.
                </span>
              )}
            </div>
          </div>

          <div className="game-statuses" aria-label="Game status checkboxes">
            {[
              { key: 'WISHLIST', label: 'Interested' },
              { key: 'PLAYED', label: 'Played' },
              { key: 'OWNED', label: 'Owned' }
            ].map(({ key, label }) => {
              const isPlayedLocked = key === 'PLAYED' && hasReviewed
              const isDisabled = !isLoggedIn || isPlayedLocked
              const isChecked = gameStatuses.includes(key) || (key === 'PLAYED' && hasReviewed)

              return (
                <label
                  key={key}
                  className={`game-status-checkbox ${isDisabled ? 'disabled' : ''}`}
                  title={
                    !isLoggedIn
                      ? 'Please log in to set game status.'
                      : isPlayedLocked
                        ? 'Delete your review before removing from Played.'
                        : undefined
                  }
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    disabled={isDisabled}
                    onChange={async () => {
                      if (isDisabled || !game?.id) return
                      const currentlyChecked = gameStatuses.includes(key)
                      try {
                        let res
                        if (currentlyChecked) {
                          res = await fetch(
                            `http://localhost:3001/api/accounts/me/statuses/${game.id}?status=${key}`,
                            {
                              method: 'DELETE',
                              headers: { Authorization: `Bearer ${token}` }
                            }
                          )
                          if (res.ok) {
                            setGameStatuses((prev) => prev.filter((s) => s !== key))
                          }
                        } else {
                          res = await fetch(`http://localhost:3001/api/accounts/me/statuses/${game.id}`, {
                            method: 'PUT',
                            headers: {
                              'Content-Type': 'application/json',
                              Authorization: `Bearer ${token}`
                            },
                            body: JSON.stringify({ status: key })
                          })
                          if (res.ok) {
                            setGameStatuses((prev) => (prev.includes(key) ? prev : [...prev, key]))
                          }
                        }
                      } catch (err) {
                        console.error('Failed to update game status:', err)
                      }
                    }}
                  />
                  <span>{label}</span>
                </label>
              )
            })}
          </div>
        </div>
      </div>

      <div className="game-page__details">
        <div className="game-page__title-row">
          <div className="game-page__heading">
            <h1 className="game-page__title">{game.title}</h1>
            {game.yearPublished != null && (
              <span className="game-page__year">({game.yearPublished})</span>
            )}
          </div>

          <div className="game-page__global-rating">
            <span className="game-page__global-label">Global rating</span>

            <div className="game-page__global-rating-main">
              <RatingStars
                rating={averageRating ?? 0}
                className="game-page__global-stars"
              />
              <div className="game-page__global-rating-score">
                <strong>
                  {averageRating == null ? '—' : averageRating.toFixed(1)}
                  <small>/5</small>
                </strong>
                <span className="game-page__global-rating-count">
                  {reviews.length} {reviews.length === 1 ? 'rating' : 'ratings'}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="game-page__facts">
          <div className="game-page__fact">
            <span>Players</span>
            <strong>{formatRange(game.minPlayers, game.maxPlayers, 'players')}</strong>
          </div>

          <div className="game-page__fact">
            <span>Play time</span>
            <strong>{formatRange(game.minPlaytime, game.maxPlaytime, 'min')}</strong>
          </div>

          <div className="game-page__fact">
            <span>Age</span>
            <strong>{game.minAge == null ? 'Not available' : `${game.minAge}+`}</strong>
          </div>

          <div className="game-page__fact">
            <span>Publisher</span>
            <strong>{game.publisher || 'Not available'}</strong>
          </div>
        </div>

        <section className="game-page__about">
          <h2>About this game</h2>
          <p>
            {game.description || 'No description available.'}
          </p>
        </section>

        <section className="game-page__tags" aria-label="Game categories and tags">
          {[
            { label: 'Genres', category: 'genres', items: game.genres },
            { label: 'Mechanics', category: 'mechanics', items: game.mechanics },
          ]
            .filter(({ items }) => items?.length)
            .map(({ label, category, items }) => (
              <div className="game-page__tag-group" key={label}>
                <span className="game-page__tag-label">{label}</span>

                <div className="game-page__tag-list">
                  {items.map((item) => (
                    <Link
                      className="game-page__tag"
                      key={item.id}
                      to={`/search?category=${category}&q=${encodeURIComponent(item.name)}`}
                    >
                      {item.name}
                    </Link>
                  ))}
                </div>
              </div>
            ))}
        </section>

        <section className="game-page__expansions">
          <h2>{game.isExpansion ? 'Base Game' : 'Expansions'}</h2>

          <div className="game-page__expansion-list">
            {game.isExpansion ? (
              game.baseGame ? (
                <Link
                  to={`/game/${game.baseGame.id}`}
                  className="game-page__expansion-card"
                >
                  {game.baseGame.image || game.baseGame.thumbnail ? (
                    <img
                      className="game-page__expansion-image"
                      src={game.baseGame.image || game.baseGame.thumbnail}
                      alt={game.baseGame.title}
                    />
                  ) : (
                    <span className="game-page__expansion-image game-page__expansion-image--placeholder">
                      No image
                    </span>
                  )}

                  <span className="game-page__expansion-title">{game.baseGame.title}</span>
                </Link>
              ) : (
                <p>Base game not listed.</p>
              )
            ) : game.expansions?.length ? (
              game.expansions.map((expansion) => (
                <Link
                  key={expansion.id}
                  to={`/game/${expansion.id}`}
                  className="game-page__expansion-card"
                >
                  {expansion.image || expansion.thumbnail ? (
                    <img
                      className="game-page__expansion-image"
                      src={expansion.image || expansion.thumbnail}
                      alt={expansion.title}
                    />
                  ) : (
                    <span className="game-page__expansion-image game-page__expansion-image--placeholder">
                      No image
                    </span>
                  )}

                  <span className="game-page__expansion-title">{expansion.title}</span>
                </Link>
              ))
            ) : (
              <p>No expansions listed.</p>
            )}
          </div>
        </section>

        <section id="reviews" ref={reviewsRef} className="game-page__reviews" aria-labelledby="game-reviews-title">
          <div className="game-page__reviews-heading">
            <h2 id="game-reviews-title">Reviews ({writtenReviews.length})</h2>

            <label className="game-page__review-sort">
              Sort by
              <select
                value={reviewSort}
                onChange={(event) => {
                  setReviewSort(event.target.value) 
                  setCurrentReviewPage(1)
                }}
              >
                <option value="date">Date</option>
                <option value="score">Score</option>
              </select>
            </label>
          </div>

          {sortedWrittenReviews.length > 0 ? (
            <>
              <div className="game-page__review-list">
                {paginatedReviews.map((review) => (
                  <article className="game-page__review" key={review.id}>
                    <header className="game-page__review-header">
                      <div className="game-page__review-author">
                        <strong>{review.user?.username || 'User'}</strong>

                        <div className="game-page__review-rating">
                          <RatingStars rating={review.rating} />
                          <span>{Number(review.rating).toFixed(1)}/5</span>
                        </div>
                      </div>

                      <time dateTime={review.createdAt}>
                        {new Date(review.createdAt).toLocaleDateString()}
                      </time>
                    </header>

                    <p>{review.content}</p>

                    {isModerator && (
                      <div className="game-page__mod-actions">
                        <button
                          type="button"
                          className="game-page__mod-btn"
                          onClick={() => handleModeratorRemove(review, true)}
                          disabled={moderatingId === review.id}
                        >
                          Remove text
                        </button>
                        <button
                          type="button"
                          className="game-page__mod-btn game-page__mod-btn--danger"
                          onClick={() => handleModeratorRemove(review, false)}
                          disabled={moderatingId === review.id}
                        >
                          {moderatingId === review.id ? 'Removing…' : 'Remove review'}
                        </button>
                        {review.userId !== user?.id && (
                          <button
                            type="button"
                            className="game-page__mod-btn game-page__mod-btn--danger"
                            onClick={() => handleBanAuthor(review)}
                            disabled={moderatingId === review.id}
                          >
                            Ban {review.user?.username || 'user'}
                          </button>
                        )}
                      </div>
                    )}
                  </article>
                ))}
              </div> 
              {reviewPageCount > 1 && (
                <nav className="game-page__review-pagination" aria-label="Review pages">
                  <button
                    type="button"
                    className="game-page__review-page"
                    onClick={() => setCurrentReviewPage(currentPage - 1)}
                    disabled={currentPage === 1}
                  >
                    Previous
                  </button>

                  {Array.from({ length: reviewPageCount }, (_, index) => index + 1).map(
                    (page) => (
                      <button
                        key={page}
                        type="button"
                        className="game-page__review-page"
                        aria-current={currentPage === page ? 'page' : undefined}
                        onClick={() => setCurrentReviewPage(page)}
                      >
                        {page}
                      </button>
                    )
                  )}

                  <button
                    type="button"
                    className="game-page__review-page"
                    onClick={() => setCurrentReviewPage(currentPage + 1)}
                    disabled={currentPage === reviewPageCount}
                  >
                    Next
                  </button>
                </nav>
              )}
            </>
          ) : (
            <p className="game-page__no-reviews">No written reviews yet.</p>
          )}

          {moderationError && (
            <p className="game-page__mod-error" role="alert">{moderationError}</p>
          )}

          {isModerator && ratingOnlyReviews.length > 0 && (
            <details className="game-page__mod-ratings">
              <summary>
                Ratings without text ({ratingOnlyReviews.length}) – only moderators see this list
              </summary>

              <ul>
                {ratingOnlyReviews.map((review) => (
                  <li key={review.id}>
                    <strong>{review.user?.username || 'User'}</strong>
                    <span className="game-page__review-rating">
                      <RatingStars rating={review.rating} />
                      <span>{Number(review.rating).toFixed(1)}/5</span>
                    </span>
                    <time dateTime={review.createdAt}>
                      {new Date(review.createdAt).toLocaleDateString()}
                    </time>
                    <button
                      type="button"
                      className="game-page__mod-btn game-page__mod-btn--danger"
                      onClick={() => handleModeratorRemove(review, false)}
                      disabled={moderatingId === review.id}
                    >
                      {moderatingId === review.id ? 'Removing…' : 'Remove rating'}
                    </button>
                    {review.userId !== user?.id && (
                      <button
                        type="button"
                        className="game-page__mod-btn game-page__mod-btn--danger"
                        onClick={() => handleBanAuthor(review)}
                        disabled={moderatingId === review.id}
                      >
                        Ban user
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>
      </div>
      





      {isReviewOpen && (
        <div
          className="review-modal-backdrop"
        >
          <section
            className="review-modal"
            ref={reviewDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="review-modal-title"
          >
            <button
              type="button"
              className="review-modal__close"
              ref={reviewCloseButtonRef}
              aria-label="Close review window"
              onClick={() => setIsReviewOpen(false)}
            >
              ×
            </button>

            <div className="review-modal__game">
              {game.image || game.thumbnail ? (
                <img
                  className="review-modal__game-image"
                  src={game.image || game.thumbnail}
                  alt={game.title}
                />
              ) : (
                <div className="review-modal__image-placeholder">No image available</div>
              )}

              <h2 id="review-modal-title">{game.title}</h2>
              <p>{game.publisher || 'Publisher not available'}</p>
            </div>

            <div className="review-modal__form">
              <div className="review-modal__rating">
                <span>Your rating</span>

                <div
                  className="review-modal__stars"
                  role="group"
                  aria-label="Choose a rating from one half to five stars"
                  onMouseLeave={() => setHoveredRating(0)}
                >
                  {[1, 2, 3, 4, 5].map((star) => {
                    const fillPercent = Math.max(
                      0,
                      Math.min(1, displayedRating - star + 1)
                    ) * 100

                    return (
                      <button
                        key={star}
                        type="button"
                        className="review-modal__star"
                        aria-label={`Rate ${star - 0.5} or ${star} stars`}
                        onMouseMove={(event) =>
                          setHoveredRating(getRatingAtPointer(event, star))
                        }
                        onClick={(event) => {
                          // Keyboard activation selects the full star.
                          const value =
                            event.detail === 0 ? star : getRatingAtPointer(event, star)
                          setReviewRating(value)
                        }}
                      >
                        <span aria-hidden="true">★</span>
                        <span
                          className="review-modal__star-fill"
                          aria-hidden="true"
                          style={{ width: `${fillPercent}%` }}
                        >
                          ★
                        </span>
                      </button>
                    )
                  })}
                </div>

                <span className="review-modal__rating-value">
                  {displayedRating ? `${displayedRating.toFixed(1)} / 5` : 'Not rated'}
                </span>
              </div>
              <div className="review-modal__review">
                <textarea
                  id="review-text"
                  rows="6"
                  placeholder="Add a review..."
                  value={reviewText}
                  onChange={(event) => setReviewText(event.target.value)}
                />
              </div>

              {reviewError && <p role="alert">{reviewError}</p>}
              <div className="review-modal__actions">
                {hasReviewed && (
                  <button
                    type="button"
                    className="review-modal__delete"
                    onClick={handleDeleteReview}
                    disabled={isSavingReview || isDeletingReview}
                  >
                    {isDeletingReview ? 'Deleting…' : 'Delete review'}
                  </button>
                )}

                <button
                  type="button"
                  className="review-modal__save"
                  onClick={handleSaveReview}
                  disabled={isSavingReview || isDeletingReview}
                >
                  {isSavingReview ? 'Saving…' : 'Save'}
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
    </main>
  )
}
