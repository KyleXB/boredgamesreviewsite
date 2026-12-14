const { test } = require('node:test')
const assert = require('node:assert/strict')
const bcrypt = require('bcryptjs')

const accountRepository = require('../repositories/accountRepository')
const accountService = require('./accountService')

test('login rejects a valid user when the password is wrong', async () => {
  const originalFindByUsername = accountRepository.findByUsername
  const originalCompare = bcrypt.compare

  try {
    accountRepository.findByUsername = async () => ({
      id: 'user-1',
      username: 'player',
      passwordHash: 'stored-hash',
      isBanned: false,
    })
    bcrypt.compare = async () => false

    await assert.rejects(
      accountService.login({
        emailOrUsername: 'player',
        password: 'wrong-password',
      }),
      (error) => error.status === 401 && error.message === 'Invalid credentials.'
    )
  } finally {
    accountRepository.findByUsername = originalFindByUsername
    bcrypt.compare = originalCompare
  }
})