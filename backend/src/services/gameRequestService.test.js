const { test } = require('node:test')
const assert = require('node:assert/strict')

const gameRepository = require('../repositories/gameRepository')
const gameRequestRepository = require('../repositories/gameRequestRepository')
const gameRequestService = require('./gameRequestService')

test('game request rejects an expansion as the chosen base game', async () => {
  const originalFindById = gameRepository.findById
  const originalCreate = gameRequestRepository.create
  let createWasCalled = false

  try {
    gameRepository.findById = async () => ({
      id: 'another-expansion',
      isExpansion: true,
    })
    gameRequestRepository.create = async () => {
      createWasCalled = true
    }

    await assert.rejects(
      gameRequestService.create({
        userId: 'user-1',
        title: 'New Expansion',
        isExpansion: true,
        baseGameId: 'another-expansion',
      }),
      (error) =>
        error.status === 400 &&
        error.message === 'Choose a base game, not another expansion.'
    )

    assert.equal(createWasCalled, false)
  } finally {
    gameRepository.findById = originalFindById
    gameRequestRepository.create = originalCreate
  }
})