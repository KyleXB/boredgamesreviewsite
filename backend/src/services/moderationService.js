// IModerationService - Application logic for moderation, bans, and IP reports
const moderationRepository = require('../repositories/moderationRepository')

function fail(status, message) {
  const error = new Error(message)
  error.status = status
  return error
}

function toPublicUser(user) {
  return {
    id: user.id,
    username: user.username,
    role: user.role,
    isBanned: user.isBanned,
    createdAt: user.createdAt,
    reviewCount: user._count?.reviews ?? 0
  }
}

const moderationService = {
  async listUsers(query) {
    const q = typeof query === 'string' ? query.trim().slice(0, 50) : ''
    const users = await moderationRepository.searchUsers({ query: q })
    return users.map(toPublicUser)
  },

  // Admins only: make an account a moderator, or a normal user again. Rules:
  // - only USER <-> MODERATOR (admin accounts can't be changed here)
  // - nobody can change their own role
  // - banned accounts can't be made moderators
  async setRole({ actor, targetId, role }) {
    if (actor.role !== 'ADMIN') {
      throw fail(403, 'Only admins can change who is a moderator.')
    }
    if (role !== 'MODERATOR' && role !== 'USER') {
      throw fail(400, 'Role must be MODERATOR or USER.')
    }
    if (typeof targetId !== 'string' || !targetId.trim()) {
      throw fail(400, 'User ID is required.')
    }

    const target = await moderationRepository.findUserById(targetId.trim())
    if (!target) throw fail(404, 'User not found.')

    if (target.id === actor.id) throw fail(400, "You can't change your own role.")
    if (target.role === 'ADMIN') throw fail(403, "Admin accounts can't be changed here.")
    if (role === 'MODERATOR' && target.isBanned) {
      throw fail(400, 'Unban this account before making it a moderator.')
    }

    if (target.role === role) return toPublicUser(target) // nothing to change

    const updated = await moderationRepository.setRole(target.id, role)
    return toPublicUser(updated)
  },

  // Ban or unban an account. Rules:
  // - nobody can ban themselves
  // - admins can't be banned here
  // - only admins can ban or unban moderators
  async setBan({ actor, targetId, banned }) {
    if (typeof targetId !== 'string' || !targetId.trim()) {
      throw fail(400, 'User ID is required.')
    }

    const target = await moderationRepository.findUserById(targetId.trim())
    if (!target) throw fail(404, 'User not found.')

    if (target.id === actor.id) {
      throw fail(400, banned ? "You can't ban your own account." : "You can't unban your own account.")
    }
    if (target.role === 'ADMIN') {
      throw fail(403, 'Admin accounts cannot be banned.')
    }
    if (target.role === 'MODERATOR' && actor.role !== 'ADMIN') {
      throw fail(403, 'Only admins can ban or unban moderators.')
    }

    if (target.isBanned === banned) {
      return toPublicUser(target) // already in that state
    }

    const updated = await moderationRepository.setBanned(target.id, banned)
    return toPublicUser(updated)
  }
}

module.exports = moderationService
