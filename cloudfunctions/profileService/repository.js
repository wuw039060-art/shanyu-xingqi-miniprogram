function createUserRepository(collection) {
  async function findByUserId(userId) {
    const result = await collection.where({ userId }).limit(1).get()
    return result.data[0] || null
  }

  return {
    findByUserId,

    async create(profile) {
      const result = await collection.add({ data: profile })
      return { _id: result._id, ...profile }
    },

    async updateByUserId(userId, updates) {
      const existing = await findByUserId(userId)
      if (!existing) return null
      await collection.doc(existing._id).update({ data: updates })
      return { ...existing, ...updates }
    },
  }
}

module.exports = { createUserRepository }
