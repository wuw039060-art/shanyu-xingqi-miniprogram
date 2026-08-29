const CHINA_OFFSET_MS = 8 * 60 * 60 * 1000

function toChinaDateKey(value) {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) throw new TypeError('occurredAt must be a valid date')
  return new Date(date.getTime() + CHINA_OFFSET_MS).toISOString().slice(0, 10)
}

function previousDateKey(dateKey) {
  const utc = new Date(`${dateKey}T00:00:00.000Z`)
  utc.setUTCDate(utc.getUTCDate() - 1)
  return utc.toISOString().slice(0, 10)
}

function calculateIncrementMinutes(previousAt, occurredAt, maxGapMinutes) {
  if (!previousAt) return 1
  const gapMinutes = (new Date(occurredAt).getTime() - new Date(previousAt).getTime()) / 60000
  if (!Number.isFinite(gapMinutes) || gapMinutes <= 0 || gapMinutes > maxGapMinutes) return 1
  return Math.max(1, Math.ceil(gapMinutes))
}

function createEngagementTracker({
  repository,
  notifier,
  thresholdMinutes = 120,
  minimumMessages = 12,
  maxGapMinutes = 5,
}) {
  if (!repository || !notifier) throw new TypeError('repository and notifier are required')

  return {
    async recordActivity({ studentId, conversationId = '', sourceMessageId = '', occurredAt }) {
      const now = occurredAt instanceof Date ? occurredAt : new Date(occurredAt || Date.now())
      const dateKey = toChinaDateKey(now)
      const existing = await repository.findEngagementMetric(studentId, dateKey)
      const increment = calculateIncrementMinutes(existing?.lastActivityAt, now, maxGapMinutes)
      const activeMinutes = (existing?.activeMinutes || 0) + increment
      const messageCount = (existing?.messageCount || 0) + 1
      const thresholdReached = Boolean(existing?.thresholdReached)
        || (activeMinutes >= thresholdMinutes && messageCount >= minimumMessages)
      let consecutiveDays = existing?.consecutiveDays || 0
      const justReached = thresholdReached && !existing?.thresholdReached

      if (justReached) {
        const yesterday = await repository.findEngagementMetric(studentId, previousDateKey(dateKey))
        consecutiveDays = yesterday?.thresholdReached ? (yesterday.consecutiveDays || 1) + 1 : 1
      }

      const metric = {
        ...(existing || {}),
        studentId,
        dateKey,
        activeMinutes,
        messageCount,
        thresholdReached,
        consecutiveDays,
        lastActivityAt: now.toISOString(),
        updatedAt: now.toISOString(),
        createdAt: existing?.createdAt || now.toISOString(),
      }
      await repository.saveEngagementMetric(metric)

      if (!justReached || await repository.hasActiveEscalatedEngagementAlert(studentId)) {
        return { metric, alerted: false }
      }

      const level = consecutiveDays >= 3 ? 'red' : 'orange'
      await notifier.notifyEngagementAlert({
        studentId,
        conversationId,
        sourceMessageId,
        level,
        consecutiveDays,
        activeMinutes,
        createdAt: now.toISOString(),
      })
      return { metric, alerted: true, level }
    },
  }
}

module.exports = {
  calculateIncrementMinutes,
  createEngagementTracker,
  previousDateKey,
  toChinaDateKey,
}
