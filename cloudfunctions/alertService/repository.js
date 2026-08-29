function createAlertServiceRepository(db) {
  const recipients = db.collection('alertRecipients')
  const assignments = db.collection('teacherStudents')
  const alerts = db.collection('alerts')
  const users = db.collection('users')
  const command = db.command

  async function findRecipient(accountId) {
    const result = await recipients.where({ accountId }).limit(1).get()
    return result.data[0] || null
  }

  return {
    findRecipient,

    async upsertRecipient(accountId, data) {
      const existing = await findRecipient(accountId)
      if (existing) {
        await recipients.doc(existing._id).update({ data })
        return { ...existing, ...data }
      }
      const record = { accountId, ...data }
      const result = await recipients.add({ data: record })
      return { _id: result._id, ...record }
    },

    async listAlertsForTeacher(teacherId) {
      const assignmentResult = await assignments.where({ teacherId, active: true }).limit(100).get()
      const studentIds = assignmentResult.data.map((item) => item.studentId)
      if (!studentIds.length) return []
      const result = await alerts
        .where({ studentId: command.in(studentIds) })
        .orderBy('createdAt', 'desc')
        .limit(100)
        .get()
      return result.data
    },

    async findStudentProfile(accountId) {
      const result = await users.where({ userId: accountId }).limit(1).get()
      return result.data[0] || null
    },

    async createAlert(data) {
      const result = await alerts.add({ data })
      return { _id: result._id, ...data }
    },
  }
}

module.exports = { createAlertServiceRepository }
