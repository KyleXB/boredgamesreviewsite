const gameRepository = require('../repositories/gameRepository')
const gameRequestRepository = require('../repositories/gameRequestRepository')

function requestError(status, message) {
  const error = new Error(message)
  error.status = status
  return error
}

const gameRequestService = {
  async create({ userId, title, bggId, note }) {
    if (typeof title !== 'string' || title.trim().length < 2 || title.trim().length > 120) {
      throw requestError(400, 'Game title must be between 2 and 120 characters.')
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
    })
  }
}

module.exports = gameRequestService