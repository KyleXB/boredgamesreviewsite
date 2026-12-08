const express = require('express')
const router = express.Router()
const gameRequestService = require('../services/gameRequestService')
const { authenticateToken, requireRole } = require('../middlewares/authMiddleware')

const moderatorsOnly = [authenticateToken, requireRole(['MODERATOR', 'ADMIN'])]

router.get('/pending', ...moderatorsOnly, async (req, res) => {
  try {
    res.json({ requests: await gameRequestService.listPending() })
  } catch (error) {
    res.status(error.status || 500).json({ error: error.message || 'Could not load game requests.' })
  }
})

router.post('/:id/approve', ...moderatorsOnly, async (req, res) => {
  try {
    const result = await gameRequestService.approve({
      requestId: req.params.id,
      reviewerId: req.user.id,
      bggId: req.body.bggId,
    })
    res.json(result)
  } catch (error) {
    res.status(error.status || 500).json({ error: error.message || 'Could not approve game request.' })
  }
})

router.post('/:id/deny', ...moderatorsOnly, async (req, res) => {
  try {
    const request = await gameRequestService.deny(req.params.id, req.user.id)
    res.json({ request })
  } catch (error) {
    res.status(error.status || 500).json({ error: error.message || 'Could not deny game request.' })
  }
})

router.post('/', authenticateToken, async (req, res) => {
  try {
    const request = await gameRequestService.create({
      userId: req.user.id,
      title: req.body.title,
      bggId: req.body.bggId,
      note: req.body.note,
      isExpansion: req.body.isExpansion,
      baseGameId: req.body.baseGameId,
    })

    res.status(201).json({ request })
  } catch (error) {
    res.status(error.status || 500).json({
      error: error.message || 'Could not submit game request.',
    })
  }
})

module.exports = router
