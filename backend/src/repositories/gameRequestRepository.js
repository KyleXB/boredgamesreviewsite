const prisma = require('../prismaClient')

const gameRequestRepository = {
  async findPendingByBggId(bggId) {
    return prisma.gameRequest.findFirst({
      where: { bggId, status: 'PENDING' },
      select: { id: true },
    })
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
}

module.exports = gameRequestRepository