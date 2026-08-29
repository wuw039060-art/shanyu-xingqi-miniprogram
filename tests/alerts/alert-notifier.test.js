const assert = require('node:assert/strict')
const test = require('node:test')

const { createAlertNotifier } = require('../../cloudfunctions/chatService/alerts/notifier')

test('stores one red alert and sends it to every subscribed assigned teacher', async () => {
  const sent = []
  let storedAlert
  let storedDeliveries
  let consumedRecipients
  const notifier = createAlertNotifier({
    repository: {
      async getStudentProfile() { return { nickname: '小雨', grade: '六年级' } },
      async listActiveRecipients(studentId) {
        assert.equal(studentId, 'student-1')
        return [{ accountId: 'teacher-1', openid: 'wx-teacher-1' }]
      },
      async createAlert(alert) { storedAlert = { _id: 'alert-1', ...alert }; return storedAlert },
      async recordDeliveries(alertId, deliveries) { storedDeliveries = { alertId, deliveries } },
      async consumeRecipients(recipients) { consumedRecipients = recipients },
    },
    messenger: {
      async send(message) { sent.push(message); return { errCode: 0 } },
    },
    clock: () => '2026-08-28 18:30',
  })

  await notifier.notifyRiskAlert({
    studentId: 'student-1',
    conversationId: 'conversation-1',
    sourceMessageId: 'message-1',
    riskType: 'self_harm',
    riskLevel: 'immediate',
    riskReason: '当前危险证据',
  })

  assert.equal(storedAlert.level, 'red')
  assert.equal(storedAlert.studentNickname, '小雨')
  assert.equal(sent.length, 1)
  assert.equal(storedAlert.studentId, 'student-1')
  assert.match(storedAlert.summary, /自伤风险/) 
  assert.equal(storedAlert.contentExcerpt, undefined)
  assert.equal(sent[0].touser, 'wx-teacher-1')
  assert.match(sent[0].page, /alert-1/)
  assert.equal(storedDeliveries.alertId, 'alert-1')
  assert.equal(consumedRecipients[0].accountId, 'teacher-1')
})

test('still stores a red alert when no recipient has subscribed', async () => {
  let stored = false
  const notifier = createAlertNotifier({
    repository: {
      async getStudentProfile() { return null },
      async listActiveRecipients() { return [] },
      async createAlert(alert) { stored = true; return { _id: 'alert-2', ...alert } },
      async recordDeliveries() {},
      async consumeRecipients() {},
    },
    messenger: { async send() { throw new Error('must not send') } },
  })

  const result = await notifier.notifyRiskAlert({
    studentId: 'student-2',
    conversationId: 'conversation-2',
    sourceMessageId: 'message-2',
    riskType: 'self_harm',
    riskLevel: 'immediate',
  })

  assert.equal(stored, true)
  assert.equal(result.deliveryCount, 0)
})

test('stores orange and yellow alerts without sending subscription messages', async () => {
  const stored = []
  let recipientQueries = 0
  const notifier = createAlertNotifier({
    repository: {
      async getStudentProfile() { return { nickname: '小雨', grade: '五年级' } },
      async listActiveRecipients() { recipientQueries += 1; return [{ openid: 'must-not-send' }] },
      async createAlert(alert) { stored.push(alert); return { _id: `alert-${stored.length}`, ...alert } },
      async recordDeliveries() {},
    },
    messenger: { async send() { throw new Error('non-red alerts must not send') } },
  })

  await notifier.notifyRiskAlert({ studentId: 'student-1', riskLevel: 'high', riskType: 'bullying' })
  await notifier.notifyRiskAlert({ studentId: 'student-1', riskLevel: 'attention', riskType: 'other' })

  assert.deepEqual(stored.map((item) => item.level), ['orange', 'yellow'])
  assert.equal(recipientQueries, 0)
})

test('stores privacy-safe long-use care signals and only pushes the third-day red escalation', async () => {
  const stored = []
  const sent = []
  const notifier = createAlertNotifier({
    repository: {
      async getStudentProfile() { return { nickname: '小雨', grade: '六年级' } },
      async listActiveRecipients() { return [{ openid: 'wx-teacher' }] },
      async createAlert(alert) { stored.push(alert); return { _id: `usage-${stored.length}`, ...alert } },
      async recordDeliveries() {},
      async consumeRecipients() {},
    },
    messenger: { async send(message) { sent.push(message) } },
  })

  await notifier.notifyEngagementAlert({ studentId: 's1', level: 'orange', consecutiveDays: 1, activeMinutes: 121 })
  await notifier.notifyEngagementAlert({ studentId: 's1', level: 'red', consecutiveDays: 3, activeMinutes: 128 })

  assert.deepEqual(stored.map((item) => item.level), ['orange', 'red'])
  assert.equal(stored[0].riskType, 'long_use')
  assert.equal(stored[0].source, 'usage_signal')
  assert.match(stored[1].summary, /连续 3 天/)
  assert.equal(stored[1].contentExcerpt, undefined)
  assert.equal(sent.length, 1)
})

test('red alert summary gives teachers concrete privacy-safe crisis facts', async () => {
  let storedAlert
  const notifier = createAlertNotifier({
    repository: {
      async getStudentProfile() { return { nickname: '小雨', grade: '六年级' } },
      async findActiveCrisisAlert() { return null },
      async listActiveRecipients() { return [] },
      async createAlert(alert) { storedAlert = { _id: 'alert-detail', ...alert }; return storedAlert },
      async recordDeliveries() {},
    },
    messenger: { async send() {} },
  })

  await notifier.notifyRiskAlert({
    studentId: 'student-1',
    conversationId: 'conversation-1',
    riskType: 'self_harm',
    riskLevel: 'immediate',
    riskAssessment: {
      intent: '明确表达当前轻生或死亡意愿',
      plan: '尚未确认具体实施计划',
      locationRisk: '水域附近',
      means: '尚未确认是否接触危险物品',
      adultPresence: '确认目前没有可信任成人陪伴',
      helpStatus: '尚未确认已联系成人或紧急服务',
      urgency: '极高',
    },
  })

  assert.match(storedAlert.summary, /明确表达当前轻生或死亡意愿/)
  assert.match(storedAlert.summary, /水域附近/)
  assert.match(storedAlert.summary, /没有可信任成人陪伴/)
  assert.match(storedAlert.summary, /尚未确认具体实施计划/)
  assert.equal(storedAlert.riskAssessment.urgency, '极高')
  assert.equal(storedAlert.contentExcerpt, undefined)
})

test('repeated messages in one active crisis update one alert and only re-push material escalation', async () => {
  const sent = []
  const updates = []
  const existing = {
    _id: 'alert-existing',
    level: 'red',
    status: 'open',
    riskAssessment: { locationRisk: '尚未确认是否位于危险地点', means: '尚未确认是否接触危险物品', urgency: '高' },
  }
  const notifier = createAlertNotifier({
    repository: {
      async getStudentProfile() { return { nickname: '小雨', grade: '六年级' } },
      async findActiveCrisisAlert() { return existing },
      async updateAlert(id, data) { updates.push({ id, data }); Object.assign(existing, data); return existing },
      async createAlert() { throw new Error('must update the active crisis instead of creating a duplicate') },
      async listActiveRecipients() { return [{ _id: 'recipient-1', openid: 'wx-teacher' }] },
      async recordDeliveries() {},
      async consumeRecipients() {},
    },
    messenger: { async send(message) { sent.push(message) } },
  })

  await notifier.notifyRiskAlert({
    studentId: 'student-1', conversationId: 'conversation-1', riskType: 'self_harm', riskLevel: 'immediate',
    riskAssessment: { locationRisk: '尚未确认是否位于危险地点', means: '尚未确认是否接触危险物品', urgency: '高' },
  })
  await notifier.notifyRiskAlert({
    studentId: 'student-1', conversationId: 'conversation-1', riskType: 'self_harm', riskLevel: 'immediate',
    riskAssessment: { locationRisk: '水域附近', means: '尚未确认是否接触危险物品', urgency: '极高' },
  })

  assert.equal(updates.length, 2)
  assert.equal(sent.length, 1)
  assert.equal(existing.riskAssessment.locationRisk, '水域附近')
})
