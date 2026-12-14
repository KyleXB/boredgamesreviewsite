const { test } = require('node:test')
const assert = require('node:assert/strict')

const gameRepository = require('../repositories/gameRepository')
const gameService = require('./gameService')

test('game creation rejects a maximum player count below the minimum', async () => {
  const originalCreateGame = gameRepository.createGame
  let createWasCalled = false

  try {
    gameRepository.createGame = async () => {
      createWasCalled = true
    }

    await assert.rejects(
      gameService.createGame({
        title: 'Test Game',
        minPlayers: 4,
        maxPlayers: 2,
      }),
      (error) =>
        error.status === 400 &&
        error.message === 'Maximum players cannot be lower than minimum players.'
    )

    assert.equal(createWasCalled, false)
  } finally {
    gameRepository.createGame = originalCreateGame
  }
})