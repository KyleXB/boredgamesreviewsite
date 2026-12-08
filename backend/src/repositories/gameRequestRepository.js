const prisma = require('../prismaClient')

const gameRequestRepository = {
  async findPendingByBggId(bggId) {
    return prisma.gameRequest.findFirst({
      where: { bggId, status: 'PENDING' },
      select: { id: true },
    })
  },

  async create({ userId, title, bggId, note }) {
    return prisma.gameRequest.create({
      data: {
        title,
        bggId,
        note,
        user: { connect: { id: userId } },
      },
      select: {
        id: true,
        title: true,
        bggId: true,
        note: true,
        status: true,
        createdAt: true,
      },
    })
  },
}

module.exports = gameRequestRepository