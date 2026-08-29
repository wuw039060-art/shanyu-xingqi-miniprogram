const assert = require('node:assert/strict')
const test = require('node:test')

const { createAlertService } = require('../../cloudfunctions/alertService/service')

function createRepository() {
  const recipients = new Map()
  const alerts = [{ _id: 'alert-1', level: 'red', studentNickname: '小雨' }]
  return {
    async findRecipient(accountId) { return recipients.get(accountId) || null },
    async upsertRecipient(accountId, data) { recipients.set(accountId, { accountId, ...data }); return recipients.get(accountId) },
    async listAlertsForTeacher(accountId) { return recipients.has(accountId) ? alerts : [] },
    async findStudentProfile(accountId) { return { userId: accountId, nickname: '小雨', grade: '五年级' } },
    async createAlert(data) { return { _id: 'help-1', ...data } },
  }
}

test('registers current teacher after WeChat subscription consent without a setup code', async () => {
  const service = createAlertService({
    repository: createRepository(),
    clock: () => '2026-08-28T10:00:00.000Z',
  })

  const result = await service.registerRecipient({ accountId: 'teacher-1', openid: 'wx-teacher', role: 'teacher' })

  assert.equal(result.accountId, 'teacher-1')
  assert.equal(result.openid, 'wx-teacher')
  assert.equal(result.active, true)
})

test('only a registered teacher can list assigned-student alerts', async () => {
  const repository = createRepository()
  const service = createAlertService({ repository })

  await assert.rejects(
    () => service.listAlerts({ accountId: 'teacher-1', openid: 'wx-teacher', role: 'teacher' }),
    (error) => error.code === 'ALERT_ACCESS_DENIED',
  )
  const teacher = { accountId: 'teacher-1', openid: 'wx-teacher', role: 'teacher' }
  await service.registerRecipient(teacher)
  const alerts = await service.listAlerts(teacher)
  assert.equal(alerts.length, 1)
})

test('students cannot register as alert recipients', async () => {
  const service = createAlertService({ repository: createRepository() })
  await assert.rejects(
    () => service.registerRecipient({ accountId: 'student-1', openid: 'wx-student', role: 'student' }),
    (error) => error.code === 'TEACHER_ONLY',
  )
})

test('student can send a privacy-safe help request without exposing chat text', async () => {
  let created
  const service = createAlertService({
    repository: {
      async findStudentProfile() { return { nickname: '小雨', grade: '五年级' } },
      async createAlert(data) { created = data; return { _id: 'help-1', ...data } },
    },
    clock: () => '2026-08-29T08:00:00.000Z',
  })

  const result = await service.createHelpRequest(
    { accountId: 'student-1', role: 'student' },
    { category: 'bullying', detail: '下课后有人堵我' },
  )

  assert.equal(result._id, 'help-1')
  assert.equal(created.level, 'orange')
  assert.equal(created.source, 'student_request')
  assert.equal(created.status, 'pending')
  assert.equal(created.summary, '学生主动表示遇到同伴欺负，希望老师尽快关心和了解情况。')
  assert.equal(created.detail, undefined)
  assert.equal(created.conversationId, undefined)
})

test('teacher cannot create a student help request', async () => {
  const service = createAlertService({ repository: createRepository() })
  await assert.rejects(
    () => service.createHelpRequest({ accountId: 'teacher-1', role: 'teacher' }, { category: 'other' }),
    (error) => error.code === 'STUDENT_ONLY',
  )
})

test('notification preference stays enabled after the current WeChat delivery authorization is consumed', async () => {
  const repository = {
    async findRecipient() {
      return { accountId: 'teacher-1', preferenceEnabled: true, deliveryReady: false, active: false }
    },
  }
  const service = createAlertService({ repository })

  const status = await service.getStatus({ accountId: 'teacher-1', openid: 'wx-teacher', role: 'teacher' })

  assert.equal(status.enabled, true)
  assert.equal(status.deliveryReady, false)
  assert.equal(status.active, true)
})
