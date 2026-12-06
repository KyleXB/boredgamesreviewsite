// Express route controller for moderation
const express = require('express')
const router = express.Router()
const moderationService = require('../services/moderationService')
const { authenticateToken, requireRole } = require('../middlewares/authMiddleware')

// Every moderation route is for moderators and admins only
router.use(authenticateToken, requireRole(['MODERATOR', 'ADMIN']))

// GET /api/moderation/users?q=name - List accounts (banned first), search by username
router.get('/users', async (req, res) => {
  try {
    const users = await moderationService.listUsers(req.query.q)
    res.json(users)
  } catch (error) {
    res.status(error.status || 500).json({ error: error.message })
  }
})

// POST /api/moderation/users/:userId/ban - Ban an account (kept in the database)
router.post('/users/:userId/ban', async (req, res) => {
  try {
    const user = await moderationService.setBan({ actor: req.user, targetId: req.params.userId, banned: true })
    res.json({ user, message: `${user.username} has been banned.` })
  } catch (error) {
    res.status(error.status || 500).json({ error: error.message })
  }
})

// POST /api/moderation/users/:userId/unban - Lift a ban
router.post('/users/:userId/unban', async (req, res) => {
  try {
    const user = await moderationService.setBan({ actor: req.user, targetId: req.params.userId, banned: false })
    res.json({ user, message: `${user.username} is no longer banned.` })
  } catch (error) {
    res.status(error.status || 500).json({ error: error.message })
  }
})

// POST /api/moderation/users/:userId/role  { role: 'MODERATOR' | 'USER' }
// Admins only: make an account a moderator, or turn a moderator back into a normal user
router.post('/users/:userId/role', requireRole(['ADMIN']), async (req, res) => {
  try {
    const user = await moderationService.setRole({
      actor: req.user,
      targetId: req.params.userId,
      role: String(req.body?.role ?? '').toUpperCase()
    })
    res.json({
      user,
      message: user.role === 'MODERATOR'
        ? `${user.username} is now a moderator.`
        : `${user.username} is no longer a moderator.`
    })
  } catch (error) {
    res.status(error.status || 500).json({ error: error.message })
  }
})

module.exports = router
