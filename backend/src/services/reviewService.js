// IReviewService - Application logic for reviews, ratings, and comments
const reviewRepository = require('../repositories/reviewRepository')

const reviewService = {
  async saveReview({ userId, gameId, rating, content }) {
    if (typeof gameId !== 'string' || !gameId.trim()) {
      const error = new Error('Game ID is required.')
      error.status = 400
      throw error
    }

    const numericRating = Number(rating)

    if (
      !Number.isFinite(numericRating) ||
      numericRating < 0.5 ||
      numericRating > 5 ||
      !Number.isInteger(numericRating * 2)
    ) {
      const error = new Error('Rating must be from 0.5 to 5 in half-star steps.')
      error.status = 400
      throw error
    }

    if (content != null && typeof content !== 'string') {
      const error = new Error('Review text must be a string.')
      error.status = 400
      throw error
    }

    const normalizedGameId = gameId.trim()

    if (!(await reviewRepository.gameExists(normalizedGameId))) {
      const error = new Error('Game not found.')
      error.status = 404
      throw error
    }

    return reviewRepository.upsertForUserAndGame({
      userId,
      gameId: normalizedGameId,
      rating: numericRating,
      content: content?.trim() || null,
    })
  },

  // Moderators/admins: remove any review completely (rating and text)
  async moderatorDeleteReview(reviewId) {
    if (typeof reviewId !== 'string' || !reviewId.trim()) {
      const error = new Error('Review ID is required.')
      error.status = 400
      throw error
    }

    if (!(await reviewRepository.deleteById(reviewId.trim()))) {
      const error = new Error('Review not found. It may already have been removed.')
      error.status = 404
      throw error
    }
  },

  // Moderators/admins: remove only the written text, keep the star rating
  async moderatorRemoveReviewText(reviewId) {
    if (typeof reviewId !== 'string' || !reviewId.trim()) {
      const error = new Error('Review ID is required.')
      error.status = 400
      throw error
    }

    if (!(await reviewRepository.clearContentById(reviewId.trim()))) {
      const error = new Error('Review not found. It may already have been removed.')
      error.status = 404
      throw error
    }
  },

  async deleteReview({ userId, gameId }) {
    if (typeof gameId !== 'string' || !gameId.trim()) {
      const error = new Error('Game ID is required.')
      error.status = 400
      throw error
    }

    const deleted = await reviewRepository.deleteForUserAndGame({
      userId,
      gameId: gameId.trim(),
    })

    if (!deleted) {
      const error = new Error('Review not found.')
      error.status = 404
      throw error
    }
  },
}

module.exports = reviewService