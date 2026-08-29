function createTeacherRepository(db) {
  const accounts = db.collection('accounts')
  const users = db.collection('users')
  const assignments = db.collection('teacherStudents')
  const alerts = db.collection('alerts')
  const careActions = db.collection('careActions')
  const command = db.command

  return {
    async findSession(openid) {
      const result = await accounts.where({ openid, status: 'active' }).limit(1).get()
      const account = result.data[0]
      return account ? { accountId: account._id, role: account.role, displayName: account.displayName } : null
    },

    async listAssignedStudents(teacherId) {
      const result = await assignments.where({ teacherId, active: true }).limit(200).get()
      const studentIds = result.data.map((item) => item.studentId)
      if (!studentIds.length) return []
      const [accountResult, profileResult] = await Promise.all([
        accounts.where({ _id: command.in(studentIds), role: 'student', status: 'active' }).limit(200).get(),
        users.where({ userId: command.in(studentIds) }).limit(200).get(),
      ])
      const profiles = new Map(profileResult.data.map((profile) => [profile.userId, profile]))
      return accountResult.data.map((account) => {
        const profile = profiles.get(account._id) || {}
        return {
          studentId: account._id,
          username: account.username,
          displayName: profile.nickname || account.displayName || account.username,
          school: profile.school || '',
          grade: profile.grade || '',
          className: profile.className || '',
        }
      })
    },

    async listAlertsForStudents(studentIds) {
      if (!studentIds.length) return []
      const result = await alerts
        .where({ studentId: command.in(studentIds) })
        .orderBy('createdAt', 'desc')
        .limit(200)
        .get()
      return result.data
    },

    async findStudentByUsername(usernameNormalized) {
      const result = await accounts.where({ usernameNormalized, role: 'student', status: 'active' }).limit(1).get()
      return result.data[0] || null
    },

    async upsertAssignment(teacherId, studentId, data) {
      const result = await assignments.where({ teacherId, studentId }).limit(1).get()
      const existing = result.data[0]
      if (existing) {
        await assignments.doc(existing._id).update({ data })
        return { ...existing, ...data }
      }
      const record = { teacherId, studentId, ...data }
      const created = await assignments.add({ data: record })
      return { _id: created._id, ...record }
    },

    async deactivateAssignment(teacherId, studentId, data) {
      const result = await assignments.where({ teacherId, studentId, active: true }).limit(1).get()
      const existing = result.data[0]
      if (!existing) return null
      await assignments.doc(existing._id).update({ data })
      return { ...existing, ...data }
    },

    async findAlert(alertId) {
      try {
        const result = await alerts.doc(alertId).get()
        return result.data || null
      } catch (error) {
        return null
      }
    },

    async isAssigned(teacherId, studentId) {
      const result = await assignments.where({ teacherId, studentId, active: true }).limit(1).get()
      return result.data.length > 0
    },

    async acknowledgeAlert(alertId, data) {
      await alerts.doc(alertId).update({ data })
      return { _id: alertId, ...data }
    },

    async updateAlert(alertId, data) {
      await alerts.doc(alertId).update({ data })
      return { _id: alertId, ...data }
    },

    async createCareAction(data) {
      const result = await careActions.add({ data })
      return { _id: result._id, ...data }
    },

    async listCareActions(alertId) {
      const result = await careActions.where({ alertId }).orderBy('createdAt', 'asc').limit(100).get()
      return result.data
    },
  }
}

module.exports = { createTeacherRepository }
