function createMemoryRepository(db) {
  const memories = db.collection('memories')
  return {
    async findSession(openid) {
      const result = await db.collection('accounts').where({ openid, status: 'active', role: 'student' }).limit(1).get()
      const account = result.data[0]
      return account ? { accountId: account._id, role: account.role } : null
    },

    async listActive(userId) {
      const result = await memories
        .where({ userId, status: 'active' })
        .orderBy('importance', 'desc')
        .orderBy('updatedAt', 'desc')
        .limit(100)
        .get()
      return result.data
    },

    async findOwned(userId, memoryId) {
      const result = await memories.where({ _id: memoryId, userId, status: 'active' }).limit(1).get()
      return result.data[0] || null
    },

    async softDelete(memoryId, updates) {
      await memories.doc(memoryId).update({ data: updates })
      return { _id: memoryId, ...updates }
    },
  }
}

module.exports = { createMemoryRepository }
