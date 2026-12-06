// IModerationRepository - Data access for reports, bans, and moderation logs
const prisma = require('../prismaClient')

// What moderators get to see about an account (no e-mail or password hash)
const USER_FIELDS = {
  id: true,
  username: true,
  role: true,
  isBanned: true,
  createdAt: true,
  _count: { select: { reviews: true } }
}

const moderationRepository = {
  // Accounts for the moderation page, optionally filtered by username
  async searchUsers({ query = '', take = 50 } = {}) {
    return await prisma.user.findMany({
      where: query ? { username: { contains: query } } : {},
      select: USER_FIELDS,
      orderBy: [{ isBanned: 'desc' }, { username: 'asc' }],
      take
    })
  },

  async findUserById(id) {
    return await prisma.user.findUnique({
      where: { id },
      select: USER_FIELDS
    })
  },

  // Change an account's role ('USER' or 'MODERATOR')
  async setRole(id, role) {
    return await prisma.user.update({
      where: { id },
      data: { role },
      select: USER_FIELDS
    })
  },

  // Ban or unban. The account is kept in the database either way.
  async setBanned(id, isBanned) {
    return await prisma.user.update({
      where: { id },
      data: { isBanned },
      select: USER_FIELDS
    })
  }
}

module.exports = moderationRepository
