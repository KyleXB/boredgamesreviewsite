// IGameService - Application logic for games, search, and category counts
const gameRepository = require('../repositories/gameRepository')

const htmlEntities = {
  '&amp;': '&',
  '&quot;': '"',
  '&lt;': '<',
  '&gt;': '>',
  '&rsquo;': '’',
  '&lsquo;': '‘',
  '&ldquo;': '“',
  '&rdquo;': '”',
  '&mdash;': '—',
  '&ndash;': '–',
  '&bull;': '•',
  '&eacute;': 'é',
  '&Eacute;': 'É',
  '&egrave;': 'è',
  '&Egrave;': 'È',
  '&uuml;': 'ü',
  '&Uuml;': 'Ü',
  '&auml;': 'ä',
  '&Auml;': 'Ä',
  '&ouml;': 'ö',
  '&Ouml;': 'Ö',
  '&agrave;': 'à',
  '&aacute;': 'á',
  '&oacute;': 'ó',
  '&iuml;': 'ï',
  '&ucirc;': 'û',
  '&uacute;': 'ú',
  '&iacute;': 'í',
  '&ograve;': 'ò',
  '&ntilde;': 'ñ',
  '&acirc;': 'â',
  '&icirc;': 'î',
  '&ccedil;': 'ç',
  '&szlig;': 'ß',
  '&times;': '×',
  '&hellip;': '…',
  '&trade;': '™',
  '&frac12;': '½',
  '&nbsp;': ' ',
  '&ordm;': 'º',
  '&acute;': '´',
  '&reg;': '®',
  '&pound;': '£',
  '&shy;': '\u00ad',
  '&copy;': '©',
  '&dagger;': '†',
  '&plusmn;': '±',
}

function decodeHtml(value) {
  if (!value) return ''

  let decoded = String(value)

  // Repeat so double-escaped values like &amp;mdash; are decoded too.
  for (let pass = 0; pass < 2; pass += 1) {
    decoded = decoded.replace(
      /&#(x[0-9a-f]+|\d+);|&[a-z][a-z0-9]+;/gi,
      (entity, code) => {
        if (code) {
          const number = code[0].toLowerCase() === 'x'
            ? parseInt(code.slice(1), 16)
            : Number(code)

          return Number.isFinite(number)
            ? String.fromCodePoint(number)
            : entity
        }

        return htmlEntities[entity] ?? entity
      }
    )
  }

  return decoded
}

const gameService = {
  // Get all games with pagination
  async getAllGames(options) {
    const games = await gameRepository.findAll(options)
    return games.map((g) => {
      const reviewCount = g.reviews ? g.reviews.length : 0
      const rating =
        reviewCount > 0
          ? (g.reviews.reduce((acc, r) => acc + r.rating, 0) / reviewCount).toFixed(1)
          : '0.0'
      return {
        ...g,
        title: decodeHtml(g.title),
        publisher: decodeHtml(g.publisher),
        baseGame: g.baseGame ? { ...g.baseGame, title: decodeHtml(g.baseGame.title) } : null,
        rating
      }
    })
  },

  // Get specific game details by ID (FR-02)
  async getGameById(id) {
    const game = await gameRepository.findById(id)
    if (!game) {
      const error = new Error('Game not found')
      error.status = 404
      throw error
    }
    return {
      ...game,
      title: decodeHtml(game.title),
      description: decodeHtml(game.description),
      publisher: decodeHtml(game.publisher),
      baseGame: game.baseGame
        ? { ...game.baseGame, title: decodeHtml(game.baseGame.title) }
        : null,
      expansions: game.expansions.map((expansion) => ({
        ...expansion,
        title: decodeHtml(expansion.title),
      })),
      genres: game.genres.map((genre) => ({
        ...genre,
        name: decodeHtml(genre.name),
      })),
      mechanics: game.mechanics.map((mechanic) => ({
        ...mechanic,
        name: decodeHtml(mechanic.name),
      })),
    }
  },

  // Search games by keyword
  async searchGames(query) {
    if (!query || typeof query !== 'string') return []
    return await gameRepository.search(query.trim())
  },

  // Get games for Popular This Week
  async getPopularGames(limit = 10) {
    const games = await gameRepository.getPopularGames(limit)

    const ranked = games
      .map((game) => {
        const reviewCount = game.reviews ? game.reviews.length : 0
        const avgRating =
          reviewCount > 0
            ? game.reviews.reduce((acc, r) => acc + r.rating, 0) / reviewCount
            : 0
        return { game, avgRating, reviewCount }
      })
      .sort((a, b) => {
        if (b.avgRating !== a.avgRating) return b.avgRating - a.avgRating
        if (b.reviewCount !== a.reviewCount) return b.reviewCount - a.reviewCount
        return (a.game.title || '').localeCompare(b.game.title || '')
      })
      .slice(0, limit)

    return ranked.map(({ game, avgRating }) => {
      // Pick up to 2 tags from genres, fallback to mechanics if needed
      const tags = []
      if (game.genres && game.genres.length > 0) {
        tags.push(...game.genres.map(g => g.name))
      }
      if (tags.length < 2 && game.mechanics && game.mechanics.length > 0) {
        for (const m of game.mechanics) {
          if (tags.length >= 2) break
          if (!tags.includes(m.name)) tags.push(m.name)
        }
      }

      return {
        id: game.id,
        title: decodeHtml(game.title),
        image: game.image || game.thumbnail,
        thumbnail: game.thumbnail,
        yearPublished: game.yearPublished,
        tags: tags.slice(0, 2),
        rating: avgRating.toFixed(1)
      }
    })
  },

  // Category counts breakdown for the landing page (Genres, Mechanics, Themes)
  async getCategoriesSummary() {
    const [genres, mechanics, themes] = await Promise.all([
      gameRepository.getGenresWithCount(),
      gameRepository.getMechanicsWithCount(),
      gameRepository.getThemesWithCount()
    ])

    return {
      genres: genres.map(g => ({ name: g.name, count: g._count.games })),
      mechanics: mechanics.map(m => ({ name: m.name, count: m._count.games })),
      themes: themes.map(t => ({ name: t.name, count: t._count.games }))
    }
  }
}

module.exports = gameService
