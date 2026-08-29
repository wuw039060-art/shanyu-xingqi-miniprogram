const { clearDemoData, seedDemoData } = require('./demo-seed')

function createAdminRepository(db) {
  const accounts = db.collection('accounts')
  const needs = db.collection('studentNeeds')
  const invites = db.collection('teacherInvites')
  const command = db.command

  return {
    async findSession(openid) {
      const result = await accounts.where({ openid, status: 'active' }).limit(1).get()
      const account = result.data[0]
      return account ? { accountId: account._id, role: account.role } : null
    },

    async listActiveNeeds() {
      const result = await needs.where({ status: command.in(['active', 'pending', 'in_progress', 'resolved']) }).limit(1000).get()
      return result.data
    },

    async countAccountsByRole() {
      const [students, teachers] = await Promise.all([
        accounts.where({ role: 'student', status: 'active' }).count(),
        accounts.where({ role: 'teacher', status: 'active' }).count(),
      ])
      return { student: students.total, teacher: teachers.total }
    },

    async createTeacherInvite(invite) {
      const result = await invites.add({ data: invite })
      return { _id: result._id, ...invite }
    },

    async updateNeedGroup(kind, category, data) {
      const result = await needs.where({ kind, category, status: command.neq('deleted') }).update({ data })
      return { updated: result.stats?.updated || 0 }
    },

    async seedDemoData(now) { return seedDemoData(db, now) },
    async clearDemoData() { return clearDemoData(db) },
  }
}

module.exports = { createAdminRepository }
