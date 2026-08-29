const assert = require('node:assert/strict')
const test = require('node:test')

let trackerModule = {}
try {
  trackerModule = require('../../cloudfunctions/chatService/engagement/tracker')
} catch (_) {
  trackerModule = {}
}

function createMemoryRepository() {
  const metrics = new Map()
  return {
    metrics,
    activeRed: false,
    async findEngagementMetric(studentId, dateKey) { return metrics.get(`${studentId}:${dateKey}`) || null },
    async saveEngagementMetric(metric) { metrics.set(`${metric.studentId}:${metric.dateKey}`, metric); return metric },
    async hasActiveEscalatedEngagementAlert() { return this.activeRed },
  }
}

test('long active chat time creates orange signals on days one and two then red on day three', async () => {
  assert.equal(typeof trackerModule.createEngagementTracker, 'function')
  const repository = createMemoryRepository()
  const alerts = []
  const tracker = trackerModule.createEngagementTracker({
    repository,
    notifier: { async notifyEngagementAlert(input) { alerts.push(input) } },
    thresholdMinutes: 6,
    minimumMessages: 2,
    maxGapMinutes: 5,
  })

  for (const day of ['2026-08-27', '2026-08-28', '2026-08-29']) {
    await tracker.recordActivity({ studentId: 's1', occurredAt: `${day}T01:00:00.000Z` })
    await tracker.recordActivity({ studentId: 's1', occurredAt: `${day}T01:05:00.000Z` })
    await tracker.recordActivity({ studentId: 's1', occurredAt: `${day}T01:06:00.000Z` })
  }

  assert.deepEqual(alerts.map((item) => ({ level: item.level, streak: item.consecutiveDays })), [
    { level: 'orange', streak: 1 },
    { level: 'orange', streak: 2 },
    { level: 'red', streak: 3 },
  ])
})

test('a missed day resets the consecutive long-use streak', async () => {
  assert.equal(typeof trackerModule.createEngagementTracker, 'function')
  const repository = createMemoryRepository()
  const alerts = []
  const tracker = trackerModule.createEngagementTracker({
    repository,
    notifier: { async notifyEngagementAlert(input) { alerts.push(input) } },
    thresholdMinutes: 1,
    minimumMessages: 1,
  })

  await tracker.recordActivity({ studentId: 's1', occurredAt: '2026-08-27T01:00:00.000Z' })
  await tracker.recordActivity({ studentId: 's1', occurredAt: '2026-08-29T01:00:00.000Z' })
  assert.deepEqual(alerts.map((item) => item.consecutiveDays), [1, 1])
})

test('an unresolved red long-use case suppresses repeated alerts', async () => {
  assert.equal(typeof trackerModule.createEngagementTracker, 'function')
  const repository = createMemoryRepository()
  repository.activeRed = true
  const alerts = []
  const tracker = trackerModule.createEngagementTracker({
    repository,
    notifier: { async notifyEngagementAlert(input) { alerts.push(input) } },
    thresholdMinutes: 1,
    minimumMessages: 1,
  })

  await tracker.recordActivity({ studentId: 's1', occurredAt: '2026-08-29T01:00:00.000Z' })
  assert.deepEqual(alerts, [])
})
