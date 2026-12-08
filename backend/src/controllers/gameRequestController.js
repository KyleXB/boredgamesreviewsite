const express = require('express')
const router = express.Router()
const gameRequestService = require('../services/gameRequestService')
const { authenticateToken } = require('../middlewares/authMiddleware')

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