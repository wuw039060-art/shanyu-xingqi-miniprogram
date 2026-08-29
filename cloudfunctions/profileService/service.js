const { validateProfile } = require('./lib/validation')

function createProfileService({ repository, clock = () => new Date().toISOString() }) {
  if (!repository) throw new TypeError('repository is required')

  return {
    async getProfile(userId) {
      return repository.findByUserId(userId)
    },

    async saveProfile(userId, input) {
      const profile = validateProfile(input)
      const existing = await repository.findByUserId(userId)
      const now = clock()

      if (existing) {
        return repository.updateByUserId(userId, {
          ...profile,
          updatedAt: now,
        })
      }

      return repository.create({
        ...profile,
        userId,
        createdAt: now,
        updatedAt: now,
      })
    },
  }
}

module.exports = { createProfileService }
