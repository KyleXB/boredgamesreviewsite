// IGameRepository - Data access for board games, genres, mechanics, and themes
const prisma = require('../prismaClient')

const gameRepository = {
  // Find all games with optional pagination and filters
  async findAll({ skip = 0, take = 50, orderBy = { createdAt: 'desc' } } = {}) {
    return await prisma.game.findMany({
      skip,
      take,
      orderBy,
      include: {
        genres: true,
        mechanics: true,
        themes: true,
        baseGame: {
          select: { id: true, title: true }
        },
        reviews: {
          select: { rating: true }
        },
        _count: {
          select: { reviews: true }
        }
      }
    })
  },

  // Find single game by internal ID or BGG ID
  async findById(id) {
    return await prisma.game.findUnique({
      where: { id },
      include: {
        genres: true,
        mechanics: true,
        themes: true,
        expansions: true,
        baseGame: true,
        reviews: {
          include: {
            user: {
              select: { id: true, username: true, role: true }
            },
            comments: true
          }
        }
      }
    })
  },

  async findByBggId(bggId) {
    return await prisma.game.findUnique({
      where: { bggId },
      include: {
        genres: true,
        mechanics: true,
        themes: true
      }
    })
  },

  // Search games by title or publisher
  async search(query) {
    const needle = String(query ?? '').trim()
    if (!needle) return []

    // Let SQLite find matches instead of loading the whole catalog and filtering
    // hydrated Prisma objects in Node. Select only fields used by the search UI.
    return prisma.game.findMany({
      where: {
        OR: [
          { title: { contains: needle } },
          { publisher: { contains: needle } }
        ]
      },
      take: 20,
      orderBy: { title: 'asc' },
      select: {
        id: true,
        title: true,
        publisher: true,
        yearPublished: true,
        minPlayers: true,
        maxPlayers: true,
        image: true,
        isExpansion: true,
        baseGame: { select: { title: true } },
        genres: { select: { name: true } },
        mechanics: { select: { name: true } },
        themes: { select: { name: true } },
        reviews: { select: { rating: true } }
      }
    })
  },

  // Category counts for landing page
  async getGenresWithCount() {
    return await prisma.genre.findMany({
      where: { games: { some: {} } },
      select: {
        name: true,
        _count: { select: { games: true } }
      },
      orderBy: { name: 'asc' }
    })
  },

  async getMechanicsWithCount() {
    return await prisma.mechanic.findMany({
      where: { games: { some: {} } },
      select: {
        name: true,
        _count: { select: { games: true } }
      },
      orderBy: { name: 'asc' }
    })
  },

  async getThemesWithCount() {
    return await prisma.theme.findMany({
      where: { games: { some: {} } },
      select: {
        name: true,
        _count: { select: { games: true } }
      },
      orderBy: { name: 'asc' }
    })
  },

  // Popular games: all reviewed games + fallback unreviewed games up to limit
  async getPopularGames(limit = 10) {
    const include = {
      genres: { take: 2, select: { name: true } },
      mechanics: { take: 2, select: { name: true } },
      reviews: { select: { rating: true } }
    }

    const reviewed = await prisma.game.findMany({
      where: { reviews: { some: {} } },
      include
    })

    if (reviewed.length >= limit) {
      return reviewed
    }

    const needed = limit - reviewed.length
    const unreviewed = await prisma.game.findMany({
      where: { reviews: { none: {} }, image: { not: null } },
      take: needed,
      orderBy: { title: 'asc' },
      include
    })

    return [...reviewed, ...unreviewed]
  },

  // Get random games with images for recommendations placeholder
  async getRandomGames(limit = 12) {
    const totalCount = await prisma.game.count({ where: { image: { not: null } } })
    const skip = Math.max(0, Math.floor(Math.random() * Math.max(1, totalCount - limit)))
    
    return await prisma.game.findMany({
      where: { image: { not: null } },
      skip,
      take: limit,
      select: {
        id: true,
        title: true,
        yearPublished: true,
        image: true,
        thumbnail: true
      }
    })
  },

  // Find a game by exact title (used to warn about duplicates on manual entry)
  async findByTitle(title) {
    return await prisma.game.findFirst({
      where: { title },
      select: { id: true, title: true }
    })
  },

  // Next unused number in the range reserved for manually added games
  // (see MANUAL_ID_START in gameService)
  async nextManualBggId(rangeStart) {
    const highest = await prisma.game.findFirst({
      where: { bggId: { gte: rangeStart } },
      orderBy: { bggId: 'desc' },
      select: { bggId: true }
    })
    return highest ? highest.bggId + 1 : rangeStart
  },

  // Create a game entered manually by a moderator (no BGG ID needed)
  async createGame(gameData, client = prisma) {
    const { genres = [], mechanics = [], themes = [], baseGameId, ...rest } = gameData
    const connectNames = (names) => ({
      connectOrCreate: names.map(name => ({
        where: { name },
        create: { name }
      }))
    })

    return await client.game.create({
      data: {
        ...rest,
        ...(baseGameId ? { baseGame: { connect: { id: baseGameId } } } : {}),
        genres: connectNames(genres),
        mechanics: connectNames(mechanics),
        themes: connectNames(themes)
      },
      include: {
        genres: true,
        mechanics: true,
        themes: true,
        baseGame: { select: { id: true, title: true } }
      }
    })
  },

  // Upsert game from BGG or manual addition (FR-02)
  async upsertGame(gameData) {
    const { genres = [], mechanics = [], themes = [], ...rest } = gameData

    return await prisma.game.upsert({
      where: { bggId: rest.bggId },
      update: {
        ...rest,
        genres: {
          connectOrCreate: genres.map(name => ({
            where: { name },
            create: { name }
          }))
        },
        mechanics: {
          connectOrCreate: mechanics.map(name => ({
            where: { name },
            create: { name }
          }))
        },
        themes: {
          connectOrCreate: themes.map(name => ({
            where: { name },
            create: { name }
          }))
        }
      },
      create: {
        ...rest,
        genres: {
          connectOrCreate: genres.map(name => ({
            where: { name },
            create: { name }
          }))
        },
        mechanics: {
          connectOrCreate: mechanics.map(name => ({
            where: { name },
            create: { name }
          }))
        },
        themes: {
          connectOrCreate: themes.map(name => ({
            where: { name },
            create: { name }
          }))
        }
      }
    })
  },

  // Fetch user's reviews and game statuses with game categories for recommendations
  async getUserInteractionHistory(userId) {
    const [reviews, statuses] = await Promise.all([
      prisma.review.findMany({
        where: { userId },
        include: {
          game: {
            include: { genres: true, mechanics: true, themes: true }
          }
        }
      }),
      prisma.userGameStatus.findMany({
        where: { userId },
        include: {
          game: {
            include: { genres: true, mechanics: true, themes: true }
          }
        }
      })
    ])
    return { reviews, statuses }
  },

  // Find candidate games matching preferred genres, mechanics, or themes
  async findCandidateRecommendations({ genreIds = [], mechanicIds = [], themeIds = [], excludeGameIds = [], take = 60 }) {
    const orConditions = []
    if (genreIds.length > 0) orConditions.push({ genres: { some: { id: { in: genreIds } } } })
    if (mechanicIds.length > 0) orConditions.push({ mechanics: { some: { id: { in: mechanicIds } } } })
    if (themeIds.length > 0) orConditions.push({ themes: { some: { id: { in: themeIds } } } })

    if (orConditions.length === 0) return []

    return await prisma.game.findMany({
      where: {
        id: { notIn: excludeGameIds },
        OR: orConditions
      },
      take,
      orderBy: { reviews: { _count: 'desc' } },
      include: {
        genres: true,
        mechanics: true,
        themes: true
      }
    })
  }
}

module.exports = gameRepository
