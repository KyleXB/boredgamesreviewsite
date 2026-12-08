// Express route controller for accounts
const express = require('express')
const router = express.Router()
const accountService = require('../services/accountService')
const { authenticateToken } = require('../middlewares/authMiddleware')

/**
 * POST /api/accounts/register
 * Register a new user account
 */
router.post('/register', async (req, res) => {
  try {
    const { email, username, password, dateOfBirth, moderatorCode } = req.body
    const result = await accountService.register({ email, username, password, dateOfBirth, moderatorCode })
    res.status(201).json(result)
  } catch (err) {
    const status = err.status || 500
    res.status(status).json({ error: err.message || 'Internal server error during registration.' })
  }
})

/**
 * POST /api/accounts/login
 * Log into an existing account
 */
router.post('/login', async (req, res) => {
  try {
    const { emailOrUsername, password } = req.body
    const result = await accountService.login({ emailOrUsername, password })
    res.status(200).json(result)
  } catch (err) {
    const status = err.status || 500
    res.status(status).json({ error: err.message || 'Internal server error during login.' })
  }
})

/**
 * GET /api/accounts/me
 * Retrieve the authenticated user's profile
 */
router.get('/me', authenticateToken, async (req, res) => {
  try {
    const profile = await accountService.getProfile(req.user.id)
    res.status(200).json({ user: profile })
  } catch (err) {
    const status = err.status || 500
    res.status(status).json({ error: err.message || 'Could not retrieve profile.' })
  }
})

/**
 * DELETE /api/accounts/me
 * Permanently delete the authenticated user's account, reviews, comments, and statuses
 */
router.delete('/me', authenticateToken, async (req, res) => {
  try {
    const result = await accountService.deleteAccount(req.user.id)
    res.status(200).json(result)
  } catch (err) {
    const status = err.status || 500
    res.status(status).json({ error: err.message || 'Could not delete account.' })
  }
})

/**
 * GET /api/accounts/me/statuses
 * Get the authenticated user's statused games
 */
router.get('/me/statuses', authenticateToken, async (req, res) => {
  try {
    const statuses = await accountService.getGameStatuses(req.user.id)
    res.status(200).json(statuses)
  } catch (err) {
    const status = err.status || 500
    res.status(status).json({ error: err.message || 'Could not retrieve game statuses.' })
  }
})

/**
 * PUT /api/accounts/me/statuses/:gameId
 * Set or update the authenticated user's status for a game
 */
router.put('/me/statuses/:gameId', authenticateToken, async (req, res) => {
  try {
    const updated = await accountService.setGameStatus(req.user.id, req.params.gameId, req.body.status)
    res.status(200).json(updated)
  } catch (err) {
    const status = err.status || 500
    res.status(status).json({ error: err.message || 'Could not update game status.' })
  }
})

/**
 * DELETE /api/accounts/me/statuses/:gameId
 * Remove the authenticated user's status for a game
 */
router.delete('/me/statuses/:gameId', authenticateToken, async (req, res) => {
  try {
    const status = req.query.status || req.body?.status || null
    const result = await accountService.removeGameStatus(req.user.id, req.params.gameId, status)
    res.status(200).json(result)
  } catch (err) {
    const status = err.status || 500
    res.status(status).json({ error: err.message || 'Could not remove game status.' })
  }
})

/**
 * GET /api/accounts/me/reviews
 * Get all ratings and reviews left by the authenticated user
 */
router.get('/me/reviews', authenticateToken, async (req, res) => {
  try {
    const reviews = await accountService.getUserReviews(req.user.id)
    res.status(200).json(reviews)
  } catch (err) {
    const status = err.status || 500
    res.status(status).json({ error: err.message || 'Could not retrieve reviews.' })
  }
})

/**
 * GET /api/accounts/search?q=...
 * Search public user profiles by username
 */
router.get('/search', async (req, res) => {
  try {
    const users = await accountService.searchUsers(req.query.q || '')
    res.status(200).json({ users })
  } catch (err) {
    const status = err.status || 500
    res.status(status).json({ error: err.message || 'Could not search users.' })
  }
})

module.exports = router
