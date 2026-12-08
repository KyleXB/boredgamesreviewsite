const prisma = require('../prismaClient')

const gameRequestRepository = {
  async findPending() {
    return prisma.gameRequest.findMany({
      where: { status: 'PENDING' },
      orderBy: { createdAt: 'asc' },
      include: {
        user: { select: { id: true, username: true } },
        baseGame: { select: { id: true, title: true } },
      },
    })
  },

  async findPendingByBggId(bggId) {
    return prisma.gameRequest.findFirst({
      where: { bggId, status: 'PENDING' },
      select: { id: true },
    })
  },

  async findById(id) {
    return prisma.gameRequest.findUnique({ where: { id } })
  },

  async create({
    userId,
    title,
    bggId,
    note,
    isExpansion,
    baseGameId,
  }) {
    return prisma.gameRequest.create({
      data: {
        title,
        bggId,
        note,
        isExpansion,
        user: { connect: { id: userId } },
        ...(baseGameId
          ? { baseGame: { connect: { id: baseGameId } } }
          : {}),
      },
      select: {
        id: true,
        title: true,
        bggId: true,
        note: true,
        isExpansion: true,
        baseGameId: true,
        baseGame: {
          select: { id: true, title: true },
        },
        status: true,
        createdAt: true,
      },
    })
  },

  async deny(id, reviewerId, moderatorNote = null) {
    return prisma.gameRequest.updateMany({
      where: { id, status: 'PENDING' },
      data: { status: 'DENIED', reviewerId, moderatorNote, reviewedAt: new Date() },
    })
  },

  async acceptWithGame(id, reviewerId, gameInput, createGame) {
    return prisma.$transaction(async (tx) => {
      const request = await tx.gameRequest.findFirst({ where: { id, status: 'PENDING' } })
      if (!request) return null
      const game = await createGame(tx, gameInput)
      const updated = await tx.gameRequest.update({
        where: { id },
        data: { status: 'APPROVED', reviewerId, gameId: game.id, reviewedAt: new Date() },
      })
      return { request: updated, game }
    })
  },
}

module.exports = gameRequestRepository
