// Express route controller for reviews
const express = require('express')
const router = express.Router()
const reviewService = require('../services/reviewService')
const { authenticateToken, requireRole } = require('../middlewares/authMiddleware')

const moderatorsOnly = [authenticateToken, requireRole(['MODERATOR', 'ADMIN'])]

router.post('/', authenticateToken, async (req, res) => {
  try {
    const review = await reviewService.saveReview({
      userId: req.user.id,
      gameId: req.body.gameId,
      rating: req.body.rating,
      content: req.body.content,
    })

    res.status(200).json({ review })
  } catch (error) {
    res.status(error.status || 500).json({
      error: error.message || 'Could not save review.',
    })
  }
})

// DELETE /api/reviews/by-id/:reviewId - Moderators/admins remove any review
// completely (its star rating and its text)
router.delete('/by-id/:reviewId', ...moderatorsOnly, async (req, res) => {
  try {
    await reviewService.moderatorDeleteReview(req.params.reviewId)
    res.status(200).json({ message: 'Review removed.' })
  } catch (error) {
    res.status(error.status || 500).json({
      error: error.message || 'Could not remove review.',
    })
  }
})

// DELETE /api/reviews/by-id/:reviewId/text - Moderators/admins remove only the
// written text of any review; the star rating stays
router.delete('/by-id/:reviewId/text', ...moderatorsOnly, async (req, res) => {
  try {
    await reviewService.moderatorRemoveReviewText(req.params.reviewId)
    res.status(200).json({ message: 'Review text removed.' })
  } catch (error) {
    res.status(error.status || 500).json({
      error: error.message || 'Could not remove review text.',
    })
  }
})

router.delete('/:gameId', authenticateToken, async (req, res) => {
  try {
    await reviewService.deleteReview({
      userId: req.user.id,
      gameId: req.params.gameId,
    })

    res.status(200).json({ message: 'Review deleted.' })
  } catch (error) {
    res.status(error.status || 500).json({
      error: error.message || 'Could not delete review.',
    })
  }
})

module.exports = router