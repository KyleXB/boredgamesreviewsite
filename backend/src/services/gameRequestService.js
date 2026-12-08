const gameRepository = require('../repositories/gameRepository')
const gameRequestRepository = require('../repositories/gameRequestRepository')

function requestError(status, message) {
  const error = new Error(message)
  error.status = status
  return error
}

const gameRequestService = {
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