function createAlertRepository(db) {
  const users = db.collection('users')
  const assignments = db.collection('teacherStudents')
  const recipients = db.collection('alertRecipients')
  const alerts = db.collection('alerts')
  const command = db.command

  return {
    async getStudentProfile(studentId) {
      const result = await users.where({ userId: studentId }).limit(1).get()
      return result.data[0] || null
    },

    async listActiveRecipients(studentId) {
      const assignmentResult = await assignments.where({ studentId, active: true }).limit(100).get()
      const teacherIds = assignmentResult.data.map((item) => item.teacherId)
      if (!teacherIds.length) return []
      const [newResult, legacyResult] = await Promise.all([
        recipients.where({ accountId: command.in(teacherIds), preferenceEnabled: true, deliveryReady: true, role: 'teacher' }).limit(100).get(),
        recipients.where({ accountId: command.in(teacherIds), active: true, role: 'teacher' }).limit(100).get(),
      ])
      const unique = new Map([...newResult.data, ...legacyResult.data].map((item) => [item._id || item.accountId, item]))
      return [...unique.values()]
    },

    async createAlert(alert) {
      const result = await alerts.add({ data: alert })
      return { _id: result._id, ...alert }
    },

    async findActiveCrisisAlert(studentId, conversationId, riskType) {
      if (!studentId || !conversationId || !riskType) return null
      const result = await alerts.where({ studentId }).limit(100).get()
      const activeStatuses = new Set(['open', 'pending', 'acknowledged', 'in_progress', 'watching'])
      return result.data
        .filter((item) => item.conversationId === conversationId && item.riskType === riskType && item.level === 'red' && activeStatuses.has(item.status))
        .sort((left, right) => String(right.lastSignalAt || right.createdAt || '').localeCompare(String(left.lastSignalAt || left.createdAt || '')))[0] || null
    },

    async updateAlert(alertId, data) {
      await alerts.doc(alertId).update({ data })
      return { _id: alertId, ...data }
    },

    async recordDeliveries(alertId, deliveries) {
      await alerts.doc(alertId).update({ data: { deliveries } })
    },

    async consumeRecipients(items, consumedAt) {
      await Promise.all(items.map(async (item) => {
        if (!item._id) return
        await recipients.doc(item._id).update({
          data: { active: false, deliveryReady: false, consumedAt, updatedAt: consumedAt },
        })
      }))
    },
  }
}

module.exports = { createAlertRepository }
