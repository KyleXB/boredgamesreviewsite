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


// Manually added games get an ID number from this range, so it can never clash
// with a real BoardGameGeek ID (those are far lower, currently under 1 million).
// The seed scripts match games by bggId, so a clash would let an import
// overwrite a manually added game.
const MANUAL_ID_START = 1000000001

// ---- Validation helpers for manually entered games ----
function badRequest(message) {
  const error = new Error(message)
  error.status = 400
  return error
}

// Optional whole number within a range; '' / null / undefined -> null
function optionalInt(value, label, min, max) {
  if (value === undefined || value === null || value === '') return null
  const n = Number(value)
  if (!Number.isInteger(n)) throw badRequest(`${label} must be a whole number.`)
  if (n < min || n > max) throw badRequest(`${label} must be between ${min} and ${max}.`)
  return n
}

function optionalText(value, label, maxLength) {
  if (value === undefined || value === null) return null
  if (typeof value !== 'string') throw badRequest(`${label} must be text.`)
  const trimmed = value.trim()
  if (trimmed.length > maxLength) throw badRequest(`${label} can be at most ${maxLength} characters.`)
  return trimmed || null
}

function optionalUrl(value, label) {
  const text = optionalText(value, label, 2000)
  if (!text) return null
  let url
  try { url = new URL(text) } catch { throw badRequest(`${label} must be a valid web address.`) }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw badRequest(`${label} must start with http:// or https://.`)
  }
  return text
}

// List of category names: trimmed, no blanks, no duplicates (case-insensitive)
function nameList(value, label) {
  if (value === undefined || value === null) return []
  if (!Array.isArray(value)) throw badRequest(`${label} must be a list.`)
  const seen = new Set()
  const result = []
  for (const item of value) {
    if (typeof item !== 'string') throw badRequest(`${label} must only contain text.`)
    const name = item.trim()
    if (!name) continue
    if (name.length > 80) throw badRequest(`Each ${label.toLowerCase()} name can be at most 80 characters.`)
    const key = name.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    result.push(name)
  }
  if (result.length > 30) throw badRequest(`At most 30 ${label.toLowerCase()} per game.`)
  return result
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

  // Create a game profile entered manually by a moderator
  async createGame(input = {}, client) {
    const title = optionalText(input.title, 'Title', 200)
    if (!title) throw badRequest('Title is required.')

    const maxYear = new Date().getFullYear() + 5
    const data = {
      title,
      description: optionalText(input.description, 'Description', 20000),
      publisher: optionalText(input.publisher, 'Publisher', 200),
      yearPublished: optionalInt(input.yearPublished, 'Year published', -5000, maxYear),
      minPlayers: optionalInt(input.minPlayers, 'Minimum players', 1, 100),
      maxPlayers: optionalInt(input.maxPlayers, 'Maximum players', 1, 100),
      minPlaytime: optionalInt(input.minPlaytime, 'Minimum playtime', 0, 10000),
      maxPlaytime: optionalInt(input.maxPlaytime, 'Maximum playtime', 0, 10000),
      minAge: optionalInt(input.minAge, 'Minimum age', 0, 99) ?? 0,
      bggId: optionalInt(input.bggId, 'BoardGameGeek ID', 1, 100000000),
      image: optionalUrl(input.image, 'Image URL'),
      thumbnail: optionalUrl(input.thumbnail, 'Thumbnail URL'),
      isExpansion: input.isExpansion === true,
      genres: nameList(input.genres, 'Genres'),
      mechanics: nameList(input.mechanics, 'Mechanics'),
      themes: nameList(input.themes, 'Themes')
    }

    // Complexity: 0–5, decimals allowed
    if (input.complexity !== undefined && input.complexity !== null && input.complexity !== '') {
      const c = Number(input.complexity)
      if (!Number.isFinite(c) || c < 0 || c > 5) throw badRequest('Complexity must be a number from 0 to 5.')
      data.complexity = Math.round(c * 100) / 100
    }

    if (data.minPlayers && data.maxPlayers && data.maxPlayers < data.minPlayers) {
      throw badRequest('Maximum players cannot be lower than minimum players.')
    }
    if (data.minPlaytime !== null && data.maxPlaytime !== null && data.maxPlaytime < data.minPlaytime) {
      throw badRequest('Maximum playtime cannot be lower than minimum playtime.')
    }

    // Thumbnail falls back to the main image
    if (!data.thumbnail && data.image) data.thumbnail = data.image

    // Expansions can point at their base game
    if (data.isExpansion && input.baseGameId) {
      const baseGame = await gameRepository.findById(String(input.baseGameId))
      if (!baseGame) throw badRequest('The chosen base game no longer exists.')
      data.baseGameId = baseGame.id
    }

    if (data.bggId !== null) {
      const existing = await gameRepository.findByBggId(data.bggId)
      if (existing) {
        const error = new Error(`A game with BoardGameGeek ID ${data.bggId} already exists: "${decodeHtml(existing.title)}".`)
        error.status = 409
        throw error
      }
    }

    // Same title is allowed (reprints, editions) unless the caller hasn't confirmed it
    if (!input.allowDuplicateTitle) {
      const sameTitle = await gameRepository.findByTitle(title)
      if (sameTitle) {
        const error = new Error(`A game called "${decodeHtml(sameTitle.title)}" already exists.`)
        error.status = 409
        error.code = 'DUPLICATE_TITLE'
        throw error
      }
    }

    // No BoardGameGeek ID given: use the next unused number in the manual range.
    // Retry if two moderators save at the same moment and pick the same number.
    const autoId = data.bggId === null
    for (let attempt = 0; attempt < 5; attempt++) {
      if (autoId) data.bggId = await gameRepository.nextManualBggId(MANUAL_ID_START)
      try {
        return await gameRepository.createGame(data, client)
      } catch (error) {
        const bggIdTaken = error.code === 'P2002' && String(error.meta?.target ?? error.message).includes('bggId')
        if (!(autoId && bggIdTaken)) throw error
      }
    }
    const error = new Error('Could not find a free ID for the game. Please try again.')
    error.status = 503
    throw error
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
