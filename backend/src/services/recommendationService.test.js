const { test } = require('node:test')
const assert = require('node:assert/strict')

const gameRepository = require('../repositories/gameRepository')
const recommendationService = require('./recommendationService')

test('ranks games using review preferences and excludes already reviewed games', async () => {
  const originalGetHistory = gameRepository.getUserInteractionHistory
  const originalFindCandidates = gameRepository.findCandidateRecommendations
  const originalGetRandomGames = gameRepository.getRandomGames

  let candidateQuery

  try {
    gameRepository.getUserInteractionHistory = async () => ({
      reviews: [
        {
          gameId: 'reviewed-game',
          rating: 5,
          game: {
            genres: [{ id: 'strategy' }],
            mechanics: [],
            themes: []
          }
        }
      ],
      statuses: []
    })

    gameRepository.findCandidateRecommendations = async (query) => {
      candidateQuery = query

      return [
        {
          id: 'matching-game',
          title: 'Matching &amp; Strategy',
          yearPublished: 2020,
          image: 'matching.jpg',
          averageRating: 4,
          genres: [{ id: 'strategy' }],
          mechanics: [],
          themes: []
        },
        {
          id: 'unrelated-game',
          title: 'Unrelated Game',
          yearPublished: 2019,
          image: 'unrelated.jpg',
          averageRating: 5,
          genres: [],
          mechanics: [],
          themes: []
        }
      ]
    }

    gameRepository.getRandomGames = async () => {
      throw new Error('Random fallback should not be used in this test')
    }

    const recommendations =
      await recommendationService.getRecommendationsForUser('user-1', 1)

    assert.deepEqual(recommendations, [
      {
        id: 'matching-game',
        title: 'Matching & Strategy',
        year: '2020',
        image: 'matching.jpg'
      }
    ])

    assert.deepEqual(candidateQuery.genreIds, ['strategy'])
    assert.deepEqual(candidateQuery.excludeGameIds, ['reviewed-game'])
    assert.equal(candidateQuery.take, 5)
  } finally {
    gameRepository.getUserInteractionHistory = originalGetHistory
    gameRepository.findCandidateRecommendations = originalFindCandidates
    gameRepository.getRandomGames = originalGetRandomGames
  }
})