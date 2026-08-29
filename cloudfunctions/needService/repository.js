function createNeedRepository(db) {
  const accounts = db.collection('accounts')
  const needs = db.collection('studentNeeds')

  return {
    async findSession(openid) {
      const result = await accounts.where({ openid, status: 'active' }).limit(1).get()
      const account = result.data[0]
      return account ? { accountId: account._id, role: account.role } : null
    },

    async create(item) {
      const result = await needs.add({ data: item })
      return { _id: result._id, ...item }
    },

    async listByStudent(studentId) {
      const result = await needs.where({ studentId }).orderBy('createdAt', 'desc').limit(50).get()
      return result.data
    },
  }
}

module.exports = { createNeedRepository }
