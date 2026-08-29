const assert = require('node:assert/strict')
const test = require('node:test')

const { createNeedService } = require('../../cloudfunctions/needService/service')

test('student submits a concise material need without exposing identity to aggregations', async () => {
  let stored
  const service = createNeedService({
    repository: { async create(item) { stored = item; return { _id: 'need-1', ...item } } },
    clock: () => '2026-08-29T00:00:00.000Z',
  })

  const result = await service.submit(
    { accountId: 'student-1', role: 'student' },
    { kind: 'material', category: 'books', detail: '想要适合初一的课外读物', priority: 2 },
  )

  assert.equal(stored.studentId, 'student-1')
  assert.equal(stored.status, 'pending')
  assert.equal(result.kind, 'material')
})

test('need submission rejects teachers and invalid categories', async () => {
  const service = createNeedService({ repository: {} })
  await assert.rejects(
    () => service.submit({ accountId: 'teacher-1', role: 'teacher' }, { kind: 'material', category: 'books', detail: '书包' }),
    (error) => error.code === 'STUDENT_ONLY',
  )
  await assert.rejects(
    () => service.submit({ accountId: 'student-1', role: 'student' }, { kind: 'material', category: 'drone', detail: '无人机' }),
    (error) => error.code === 'VALIDATION_ERROR',
  )
})

test('student lists only their own submitted needs', async () => {
  const service = createNeedService({
    repository: {
      async listByStudent(studentId) {
        assert.equal(studentId, 'student-1')
        return [{ _id: 'need-1', studentId, kind: 'teaching', category: 'english', detail: '希望多一些口语课' }]
      },
    },
  })
  const items = await service.listMine({ accountId: 'student-1', role: 'student' })
  assert.equal(items.length, 1)
})
