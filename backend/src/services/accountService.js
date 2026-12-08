// IAccountService - Application logic for accounts and authentication
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const crypto = require('crypto')
const accountRepository = require('../repositories/accountRepository')

const JWT_SECRET = process.env.JWT_SECRET || 'boredgames_default_secret_key'
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d'

// Secret code that lets someone register as a moderator (set in .env).
// If it's not set, moderator sign-up is turned off.
const MODERATOR_SIGNUP_CODE = process.env.MODERATOR_SIGNUP_CODE || ''

// Compare codes without leaking how many characters matched
function codesMatch(given, expected) {
  const a = crypto.createHash('sha256').update(String(given)).digest()
  const b = crypto.createHash('sha256').update(String(expected)).digest()
  return crypto.timingSafeEqual(a, b)
}
const VALID_GAME_STATUSES = ['VIEWED', 'WISHLIST', 'PLAYED', 'OWNED']

const accountService = {
  /**
   * Helper: generate a signed JWT
   */
  generateToken(user) {
    return jwt.sign(
      {
        id: user.id,
        email: user.email,
        username: user.username,
        role: user.role
      },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    )
  },

  /**
   * Register a new user
   */
  async register({ email, username, password, dateOfBirth = null, moderatorCode }) {
    if (!email || !username || !password) {
      throw { status: 400, message: 'Email, username, and password are required.' }
    }

    // Basic format validations
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(email)) {
      throw { status: 400, message: 'Invalid email address format.' }
    }

    if (username.length < 3 || username.length > 30) {
      throw { status: 400, message: 'Username must be between 3 and 30 characters.' }
    }

    if (password.length < 8) {
      throw { status: 400, message: 'Password must be at least 8 characters long.' }
    }
    if (!/\d/.test(password)) {
      throw { status: 400, message: 'Password must contain at least 1 number.' }
    }
    if (!/[A-Z]/.test(password)) {
      throw { status: 400, message: 'Password must contain at least 1 capital letter.' }
    }

    // Check uniqueness
    const existingEmail = await accountRepository.findByEmail(email)
    if (existingEmail?.isBanned) {
      // Banned accounts stay in the database, so their e-mail can't be reused
      throw { status: 403, message: 'This e-mail address belongs to a banned account and cannot be used to create a new account.' }
    }
    if (existingEmail) {
      throw { status: 409, message: 'An account with this email already exists.' }
    }

    const existingUsername = await accountRepository.findByUsername(username)
    if (existingUsername) {
      throw { status: 409, message: 'This username is already taken.' }
    }

    // Moderator sign-up: only with the correct code from .env
    let role = 'USER'
    if (moderatorCode !== undefined && moderatorCode !== null && moderatorCode !== '') {
      if (!MODERATOR_SIGNUP_CODE) {
        throw { status: 403, message: 'Moderator sign-up is turned off on this server.' }
      }
      if (!codesMatch(moderatorCode, MODERATOR_SIGNUP_CODE)) {
        throw { status: 403, message: 'Incorrect moderator code.' }
      }
      role = 'MODERATOR'
    }

    // Hash password with salt rounds = 10
    const passwordHash = await bcrypt.hash(password, 10)

    // Save to database
    const newUser = await accountRepository.create({
      email,
      username,
      passwordHash,
      dateOfBirth,
      role
    })

    const token = this.generateToken(newUser)

    return {
      user: newUser,
      token
    }
  },

  /**
   * Authenticate and log in an existing user
   */
  async login({ emailOrUsername, password }) {
    if (!emailOrUsername || !password) {
      throw { status: 400, message: 'Email/username and password are required.' }
    }

    // Look up by email first, then username
    let user = null
    if (emailOrUsername.includes('@')) {
      user = await accountRepository.findByEmail(emailOrUsername)
    } else {
      user = await accountRepository.findByUsername(emailOrUsername)
    }

    if (!user) {
      throw { status: 401, message: 'Invalid credentials.' }
    }

    // Verify password hash first, so the ban message is only shown to the
    // account's owner (and doesn't reveal to others that an account is banned)
    const isMatch = await bcrypt.compare(password, user.passwordHash)
    if (!isMatch) {
      throw { status: 401, message: 'Invalid credentials.' }
    }

    // Check account ban status
    if (user.isBanned) {
      throw { status: 403, message: 'Your account has been banned. Please contact support.' }
    }

    const token = this.generateToken(user)

    // Return sanitized user object (exclude passwordHash)
    const sanitizedUser = {
      id: user.id,
      email: user.email,
      username: user.username,
      dateOfBirth: user.dateOfBirth,
      role: user.role,
      isBanned: user.isBanned,
      createdAt: user.createdAt
    }

    return {
      user: sanitizedUser,
      token
    }
  },

  /**
   * Fetch current user profile by ID
   */
  async getProfile(userId) {
    const user = await accountRepository.findById(userId)
    if (!user) {
      throw { status: 404, message: 'User not found.' }
    }
    return user
  },

  /**
   * Delete a user's account and all associated reviews, comments, and statuses
   */
  async deleteAccount(userId) {
    const user = await accountRepository.findById(userId)
    if (!user) {
      throw { status: 404, message: 'User not found.' }
    }
    await accountRepository.deleteById(userId)
    return { message: 'Account and associated data deleted.' }
  },

  /**
   * Get all statused games for a user (and ensure reviewed games appear as PLAYED)
   */
  async getGameStatuses(userId) {
    const [statuses, reviews] = await Promise.all([
      accountRepository.getGameStatuses(userId),
      accountRepository.getUserReviews(userId)
    ])

    const hasPlayed = new Set(
      statuses.filter((s) => s.status === 'PLAYED').map((s) => s.gameId)
    )

    const syntheticPlayed = reviews
      .filter((r) => !hasPlayed.has(r.gameId))
      .map((r) => ({
        id: `reviewed-${r.gameId}`,
        userId,
        gameId: r.gameId,
        status: 'PLAYED',
        updatedAt: r.updatedAt,
        isFromReview: true,
        game: r.game
      }))

    return [...statuses, ...syntheticPlayed]
  },

  /**
   * Set or update a user's status for a game
   */
  async setGameStatus(userId, gameId, status) {
    const normalized = String(status || '').toUpperCase()
    if (!VALID_GAME_STATUSES.includes(normalized)) {
      throw { status: 400, message: `Invalid status. Must be one of: ${VALID_GAME_STATUSES.join(', ')}.` }
    }
    return await accountRepository.upsertGameStatus(userId, gameId, normalized)
  },

  /**
   * Remove a user's status for a game
   */
  async removeGameStatus(userId, gameId, status = null) {
    const normalized = status ? String(status).toUpperCase() : null
    if (normalized && !VALID_GAME_STATUSES.includes(normalized)) {
      throw { status: 400, message: `Invalid status. Must be one of: ${VALID_GAME_STATUSES.join(', ')}.` }
    }
    await accountRepository.deleteGameStatus(userId, gameId, normalized)
    return { message: 'Game status removed.' }
  },

  /**
   * Get all ratings & reviews left by a user
   */
  async getUserReviews(userId) {
    return await accountRepository.getUserReviews(userId)
  },

  /**
   * Search users by username
   */
  async searchUsers(query = '') {
    return await accountRepository.searchUsers(query)
  }
}

module.exports = accountService
