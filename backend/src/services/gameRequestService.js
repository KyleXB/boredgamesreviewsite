const gameRepository = require('../repositories/gameRepository')
const gameRequestRepository = require('../repositories/gameRequestRepository')
const gameService = require('./gameService')
const bggService = require('./bggService')

function requestError(status, message) {
  const error = new Error(message)
  error.status = status
  return error
}

const gameRequestService = {
  async listPending() {
    return gameRequestRepository.findPending()
  },

  async deny(requestId, reviewerId) {
    const result = await gameRequestRepository.deny(requestId, reviewerId)
    if (!result.count) throw requestError(404, 'This pending request was not found. It may already have been reviewed.')
    return { id: requestId, status: 'DENIED' }
  },

  async approve({ requestId, reviewerId, bggId }) {
    const request = await gameRequestRepository.findById(requestId)
    if (!request || request.status !== 'PENDING') {
      throw requestError(404, 'This pending request was not found. It may already have been reviewed.')
    }

    const suppliedId = bggId !== undefined && bggId !== null && String(bggId).trim() !== ''
    const finalBggId = suppliedId ? Number(bggId) : request.bggId
    if (!finalBggId) throw requestError(400, 'Enter a BoardGameGeek ID before approving this request.')
    if (!Number.isSafeInteger(finalBggId) || finalBggId <= 0) {
      throw requestError(400, 'Enter a valid BoardGameGeek ID.')
    }

    const bggGame = await bggService.getGame(finalBggId)
    if (bggGame.isExpansion !== request.isExpansion) {
      throw requestError(409, 'The BoardGameGeek ID is for a different game type. Check whether this request is an expansion, then try again.')
    }

    const result = await gameRequestRepository.acceptWithGame(
      requestId,
      reviewerId,
      {
        ...bggGame,
        baseGameId: bggGame.isExpansion ? request.baseGameId || undefined : undefined,
        allowDuplicateTitle: true,
      },
      (tx, gameInput) => gameService.createGame(gameInput, tx),
    )
    if (!result) throw requestError(404, 'This pending request was already reviewed.')
    return result
  },

  async create({
    userId,
    title,
    bggId,
    note,
    isExpansion = false,
    baseGameId = null,
  }) {
    if (
      typeof title !== 'string' ||
      title.trim().length < 2 ||
      title.trim().length > 120
    ) {
      throw requestError(400, 'Game title must be between 2 and 120 characters.')
    }

    if (typeof isExpansion !== 'boolean') {
      throw requestError(400, 'Expansion selection must be true or false.')
    }

    const hasBggId =
      bggId !== undefined &&
      bggId !== null &&
      String(bggId).trim() !== ''

    const numericBggId = hasBggId ? Number(bggId) : null

    if (
      hasBggId &&
      (!Number.isSafeInteger(numericBggId) || numericBggId <= 0)
    ) {
      throw requestError(400, 'Enter a valid BoardGameGeek ID.')
    }

    if (note != null && typeof note !== 'string') {
      throw requestError(400, 'The note must be text.')
    }

    if (note && note.length > 500) {
      throw requestError(400, 'The note must be 500 characters or fewer.')
    }

    let selectedBaseGameId = null

    if (isExpansion) {
      if (typeof baseGameId !== 'string' || !baseGameId.trim()) {
        throw requestError(400, 'Choose the base game for this expansion.')
      }

      selectedBaseGameId = baseGameId.trim()
      const baseGame = await gameRepository.findById(selectedBaseGameId)

      if (!baseGame) {
        throw requestError(404, 'The selected base game was not found.')
      }

      if (baseGame.isExpansion) {
        throw requestError(400, 'Choose a base game, not another expansion.')
      }
    }

    if (numericBggId !== null) {
      if (await gameRepository.findByBggId(numericBggId)) {
        throw requestError(409, 'This game is already in the catalog.')
      }

      if (await gameRequestRepository.findPendingByBggId(numericBggId)) {
        throw requestError(409, 'A request for this game is already pending.')
      }
    }

    return gameRequestRepository.create({
      userId,
      title: title.trim(),
      bggId: numericBggId,
      note: note?.trim() || null,
      isExpansion,
      baseGameId: selectedBaseGameId,
    })
  }
}

module.exports = gameRequestService
