// IRecommendationService - Application logic for game recommendations
const gameRepository = require('../repositories/gameRepository')
const accountRepository = require('../repositories/accountRepository')

function decodeHtml(str) {
  if (!str) return ''
  return str
    .replace(/&#039;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
}

const STATUS_WEIGHTS = {
  OWNED: 3,
  PLAYED: 3,
  WISHLIST: 2,
  VIEWED: 0.5
}

function addWeights(map, items, weight) {
  for (const item of items || []) {
    map.set(item.id, (map.get(item.id) || 0) + weight)
  }
}

function formatGame(g) {
  return {
    id: g.id,
    title: decodeHtml(g.title),
    year: g.yearPublished ? String(g.yearPublished) : '',
    image: g.image || g.thumbnail
  }
}

const recommendationService = {
  // Personalized recommendations based on user's reviews & game statuses,
  // with a random discovery fallback for guests or users with no history.
  async getRecommendationsForUser(userId = null, limit = 12) {
    if (!userId) {
      const games = await gameRepository.getRandomGames(limit)
      return games.map(formatGame)
    }

    const { reviews, statuses } = await gameRepository.getUserInteractionHistory(userId)

    if (reviews.length === 0 && statuses.length === 0) {
      const games = await gameRepository.getRandomGames(limit)
      return games.map(formatGame)
    }

    const genreWeights = new Map()
    const mechanicWeights = new Map()
    const themeWeights = new Map()
    const excludeIds = new Set()

    for (const r of reviews) {
      excludeIds.add(r.gameId)
      const weight = r.rating >= 4 ? 4 : r.rating === 3 ? 1 : -2
      addWeights(genreWeights, r.game?.genres, weight)
      addWeights(mechanicWeights, r.game?.mechanics, weight)
      addWeights(themeWeights, r.game?.themes, weight)
    }

    for (const s of statuses) {
      if (s.status === 'OWNED' || s.status === 'PLAYED') {
        excludeIds.add(s.gameId)
      }
      const weight = STATUS_WEIGHTS[s.status] ?? 1
      addWeights(genreWeights, s.game?.genres, weight)
      addWeights(mechanicWeights, s.game?.mechanics, weight)
      addWeights(themeWeights, s.game?.themes, weight)
    }

    const positiveIds = (map) =>
      [...map.entries()]
        .filter(([, w]) => w > 0)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10)
        .map(([id]) => id)

    const candidates = await gameRepository.findCandidateRecommendations({
      genreIds: positiveIds(genreWeights),
      mechanicIds: positiveIds(mechanicWeights),
      themeIds: positiveIds(themeWeights),
      excludeGameIds: [...excludeIds],
      take: limit * 5
    })

    const scored = candidates
      .map((game) => {
        let score = (game.averageRating || 0) * 0.25
        for (const g of game.genres || []) score += (genreWeights.get(g.id) || 0) * 1.2
        for (const m of game.mechanics || []) score += (mechanicWeights.get(m.id) || 0) * 1.5
        for (const t of game.themes || []) score += (themeWeights.get(t.id) || 0) * 1.0
        return { game, score }
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map(({ game }) => formatGame(game))

    if (scored.length < limit) {
      const seen = new Set([...excludeIds, ...scored.map((g) => g.id)])
      const fallback = await gameRepository.getRandomGames(limit - scored.length + 5)
      for (const g of fallback) {
        if (scored.length >= limit) break
        if (!seen.has(g.id)) {
          seen.add(g.id)
          scored.push(formatGame(g))
        }
      }
    }

    return scored
  }
}

module.exports = recommendationService

