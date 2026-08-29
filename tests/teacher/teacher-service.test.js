const assert = require('node:assert/strict')
const test = require('node:test')

const { createTeacherService } = require('../../cloudfunctions/teacherService/service')

test('teacher dashboard only aggregates assigned students and their alerts', async () => {
  const service = createTeacherService({
    repository: {
      async listAssignedStudents(teacherId) {
        assert.equal(teacherId, 'teacher-1')
        return [
          { studentId: 'student-1', username: 'xiaoyu', displayName: '小雨', grade: '六年级' },
          { studentId: 'student-2', username: 'xiaoming', displayName: '小明', grade: '初一' },
        ]
      },
      async listAlertsForStudents(studentIds) {
        assert.deepEqual(studentIds, ['student-1', 'student-2'])
        return [
          { _id: 'alert-1', studentId: 'student-1', level: 'red', status: 'open', riskAssessment: { intent: '明确表达当前轻生或死亡意愿', locationRisk: '水域附近', urgency: '极高' }, signalCount: 2 },
          { _id: 'alert-2', studentId: 'student-1', level: 'orange', status: 'acknowledged', conversationId: 'private-chat', sourceMessageId: 'private-message' },
          { _id: 'alert-3', studentId: 'student-2', level: 'yellow', status: 'open' },
        ]
      },
    },
  })

  const dashboard = await service.getDashboard({ accountId: 'teacher-1', role: 'teacher' })

  assert.equal(dashboard.summary.studentCount, 2)
  assert.equal(dashboard.summary.openAlertCount, 3)
  assert.deepEqual(dashboard.summary.levelCounts, { red: 1, orange: 1, yellow: 1 })
  assert.equal(dashboard.students[0].openAlertCount, 2)
  assert.equal(dashboard.students[1].openAlertCount, 1)
  assert.deepEqual(dashboard.alerts.map((alert) => alert.level), ['red', 'orange', 'yellow'])
  assert.equal(dashboard.alerts[1].conversationId, undefined)
  assert.equal(dashboard.alerts[1].sourceMessageId, undefined)
  assert.equal(dashboard.alerts[0].riskAssessment.locationRisk, '水域附近')
  assert.equal(dashboard.alerts[0].signalCount, 2)
})

test('students cannot access teacher dashboard', async () => {
  const service = createTeacherService({ repository: {} })
  await assert.rejects(
    () => service.getDashboard({ accountId: 'student-1', role: 'student' }),
    (error) => error.code === 'TEACHER_ONLY',
  )
})

test('teacher dashboard collapses duplicate active red signals from the same crisis conversation', async () => {
  const service = createTeacherService({
    repository: {
      async listAssignedStudents() { return [{ studentId: 'student-1', username: 'xiaoyu', displayName: '小雨' }] },
      async listAlertsForStudents() {
        return [
          { _id: 'red-new', studentId: 'student-1', conversationId: 'conversation-1', riskType: 'self_harm', level: 'red', status: 'open', signalCount: 1, createdAt: '2026-08-29T10:02:00Z', summary: '最新研判' },
          { _id: 'red-old', studentId: 'student-1', conversationId: 'conversation-1', riskType: 'self_harm', level: 'red', status: 'open', signalCount: 1, createdAt: '2026-08-29T10:00:00Z', summary: '旧研判' },
        ]
      },
    },
  })

  const dashboard = await service.getDashboard({ accountId: 'teacher-1', role: 'teacher' })

  assert.equal(dashboard.alerts.length, 1)
  assert.equal(dashboard.alerts[0]._id, 'red-new')
  assert.equal(dashboard.alerts[0].signalCount, 2)
  assert.equal(dashboard.summary.highPriorityCount, 1)
})

test('teacher can only acknowledge alerts for assigned students', async () => {
  let update
  const service = createTeacherService({
    repository: {
      async findAlert(alertId) { return { _id: alertId, studentId: 'student-1', status: 'open' } },
      async isAssigned(teacherId, studentId) { return teacherId === 'teacher-1' && studentId === 'student-1' },
      async acknowledgeAlert(alertId, data) { update = { alertId, ...data }; return update },
    },
    clock: () => '2026-08-28T12:00:00.000Z',
  })

  const result = await service.acknowledgeAlert(
    { accountId: 'teacher-1', role: 'teacher' },
    'alert-1',
  )

  assert.equal(result.status, 'in_progress')
  assert.equal(result.acknowledgedBy, 'teacher-1')
  assert.equal(update.alertId, 'alert-1')
})

test('teacher adds an existing student account to their own roster', async () => {
  const service = createTeacherService({
    repository: {
      async findStudentByUsername(username) {
        assert.equal(username, 'xiaoyu')
        return { _id: 'student-1', role: 'student', displayName: '小雨' }
      },
      async upsertAssignment(teacherId, studentId) {
        return { _id: 'assignment-1', teacherId, studentId, active: true }
      },
    },
  })

  const assignment = await service.addStudent(
    { accountId: 'teacher-1', role: 'teacher' },
    ' XiaoYu ',
  )
  assert.equal(assignment.studentId, 'student-1')
  assert.equal(assignment.teacherId, 'teacher-1')
})

test('teacher can remove only a student from their own roster', async () => {
  let removed
  const service = createTeacherService({
    repository: {
      async isAssigned(teacherId, studentId) { return teacherId === 'teacher-1' && studentId === 'student-1' },
      async deactivateAssignment(teacherId, studentId, updates) {
        removed = { teacherId, studentId, ...updates }
        return removed
      },
    },
    clock: () => '2026-08-28T13:00:00.000Z',
  })

  const result = await service.removeStudent(
    { accountId: 'teacher-1', role: 'teacher' },
    'student-1',
  )
  assert.equal(result.active, false)
  assert.equal(removed.teacherId, 'teacher-1')
})

test('teacher can move an assigned alert through the care workflow and append an action', async () => {
  const updates = []
  const actions = []
  let alert = { _id: 'alert-1', studentId: 'student-1', status: 'pending' }
  const repository = {
    async findAlert() { return alert },
    async isAssigned() { return true },
    async updateAlert(alertId, data) { updates.push({ alertId, ...data }); alert = { ...alert, ...data }; return alert },
    async createCareAction(data) { actions.push(data); return { _id: 'care-1', ...data } },
    async listCareActions() { return actions },
  }
  const service = createTeacherService({ repository, clock: () => '2026-08-29T09:00:00.000Z' })
  const teacher = { accountId: 'teacher-1', role: 'teacher' }

  const started = await service.startCare(teacher, 'alert-1')
  assert.equal(started.status, 'in_progress')
  await service.addCareAction(teacher, 'alert-1', { type: 'talked', note: '已当面关心，学生愿意继续沟通。' })
  const watching = await service.setCareStatus(teacher, 'alert-1', 'watching')

  assert.equal(watching.status, 'watching')
  assert.equal(actions.length, 3)
  assert.equal(actions[1].note, '已当面关心，学生愿意继续沟通。')
  assert.equal(actions[1].stage, 'in_progress')
})

test('care workflow rejects invalid transitions and unassigned alerts', async () => {
  const service = createTeacherService({
    repository: {
      async findAlert() { return { _id: 'alert-1', studentId: 'student-1', status: 'pending' } },
      async isAssigned() { return false },
    },
  })
  await assert.rejects(
    () => service.startCare({ accountId: 'teacher-2', role: 'teacher' }, 'alert-1'),
    (error) => error.code === 'ALERT_ACCESS_DENIED',
  )
})

test('care workflow requires a note in each stage and forbids skipping ahead', async () => {
  let alert = { _id: 'alert-1', studentId: 'student-1', status: 'in_progress' }
  const actions = []
  const repository = {
    async findAlert() { return alert },
    async isAssigned() { return true },
    async updateAlert(id, data) { alert = { ...alert, ...data }; return alert },
    async createCareAction(data) { const item = { _id: `care-${actions.length + 1}`, ...data }; actions.push(item); return item },
    async listCareActions() { return actions },
  }
  const service = createTeacherService({ repository, clock: () => '2026-08-29T10:00:00.000Z' })
  const teacher = { accountId: 'teacher-1', role: 'teacher' }

  await assert.rejects(
    () => service.setCareStatus(teacher, 'alert-1', 'watching'),
    (error) => error.code === 'CARE_RECORD_REQUIRED',
  )
  await assert.rejects(
    () => service.setCareStatus(teacher, 'alert-1', 'resolved'),
    (error) => error.code === 'INVALID_CARE_TRANSITION',
  )

  const followup = await service.addCareAction(teacher, 'alert-1', { type: 'talked', note: '已当面确认学生目前安全，并联系监护人。' })
  assert.equal(followup.stage, 'in_progress')
  await service.setCareStatus(teacher, 'alert-1', 'watching')

  await assert.rejects(
    () => service.setCareStatus(teacher, 'alert-1', 'resolved'),
    (error) => error.code === 'CARE_RECORD_REQUIRED',
  )
  const observation = await service.addCareAction(teacher, 'alert-1', { type: 'talked', note: '连续观察两天，学生到校和课堂状态稳定。' })
  assert.equal(observation.stage, 'watching')
  const resolved = await service.setCareStatus(teacher, 'alert-1', 'resolved')
  assert.equal(resolved.status, 'resolved')
})
