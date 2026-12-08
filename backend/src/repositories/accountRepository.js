// IAccountRepository - Data access for user accounts
const prisma = require('../prismaClient')

const accountRepository = {
  // Find a user by their unique email
  async findByEmail(email) {
    return await prisma.user.findUnique({
      where: { email: email.toLowerCase() }
    })
  },

  // Find a user by their unique username
  async findByUsername(username) {
    return await prisma.user.findUnique({
      where: { username }
    })
  },

  // Find a user by ID with optional selection or relations
  async findById(id) {
    return await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        username: true,
        dateOfBirth: true,
        role: true,
        isBanned: true,
        createdAt: true,
        updatedAt: true
      }
    })
  },

  // Create a new user record
  async create({ email, username, passwordHash, dateOfBirth = null, role = 'USER' }) {
    return await prisma.user.create({
      data: {
        email: email.toLowerCase(),
        username,
        passwordHash,
        dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null,
        role
      },
      select: {
        id: true,
        email: true,
        username: true,
        dateOfBirth: true,
        role: true,
        isBanned: true,
        createdAt: true
      }
    })
  },

  // Update user profile or ban status
  async update(id, data) {
    return await prisma.user.update({
      where: { id },
      data,
      select: {
        id: true,
        email: true,
        username: true,
        dateOfBirth: true,
        role: true,
        isBanned: true,
        updatedAt: true
      }
    })
  },

  // Delete user and all associated data (reviews, comments, game statuses)
  async deleteById(userId) {
    return await prisma.$transaction([
      prisma.comment.deleteMany({ where: { userId } }),
      prisma.review.deleteMany({ where: { userId } }),
      prisma.userGameStatus.deleteMany({ where: { userId } }),
      prisma.user.delete({ where: { id: userId } })
    ])
  },

  // Get all game statuses for a user
  async getGameStatuses(userId) {
    return await prisma.userGameStatus.findMany({
      where: { userId },
      include: {
        game: {
          select: {
            id: true,
            title: true,
            yearPublished: true,
            image: true,
            thumbnail: true
          }
        }
      },
      orderBy: { updatedAt: 'desc' }
    })
  },

  // Set a user's status for a specific game (supports multiple statuses per game)
  async upsertGameStatus(userId, gameId, status) {
    return await prisma.userGameStatus.upsert({
      where: { userId_gameId_status: { userId, gameId, status } },
      update: { status },
      create: { userId, gameId, status },
      include: {
        game: {
          select: {
            id: true,
            title: true,
            yearPublished: true,
            image: true,
            thumbnail: true
          }
        }
      }
    })
  },

  // Remove a user's status (or all statuses if status is omitted) for a specific game
  async deleteGameStatus(userId, gameId, status = null) {
    const where = status ? { userId, gameId, status } : { userId, gameId }
    return await prisma.userGameStatus.deleteMany({ where })
  },

  // Get all reviews/ratings left by a user
  async getUserReviews(userId) {
    return await prisma.review.findMany({
      where: { userId },
      include: {
        game: {
          select: {
            id: true,
            title: true,
            yearPublished: true,
            image: true,
            thumbnail: true
          }
        }
      },
      orderBy: { updatedAt: 'desc' }
    })
  },

  // Search public user profiles by username (accent-insensitive)
  async searchUsers(query = '') {
    const normalize = (str) =>
      String(str ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()

    const needle = normalize(query.trim())
    const users = await prisma.user.findMany({
      where: { isBanned: false },
      select: {
        id: true,
        username: true,
        role: true,
        createdAt: true,
        _count: {
          select: { reviews: true, gameStatuses: true }
        }
      },
      orderBy: { username: 'asc' }
    })

    if (!needle) return users.slice(0, 50)
    return users.filter((u) => normalize(u.username).includes(needle)).slice(0, 50)
  }
}

module.exports = accountRepository
