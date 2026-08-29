const assert = require('node:assert/strict')
const test = require('node:test')

const { createAdminService } = require('../../cloudfunctions/adminService/service')
const { createDemoDataset, generateDemoPassword } = require('../../cloudfunctions/adminService/demo-seed')
const { createPasswordHasher } = require('../../cloudfunctions/authService/password')

test('project administrator sees anonymous material and teaching aggregates', async () => {
  const service = createAdminService({
    repository: {
      async listActiveNeeds() {
        return [
          { studentId: 'private-1', kind: 'material', category: 'books', detail: '课外书 足球', status: 'active', createdAt: '2026-08-02T00:00:00.000Z' },
          { studentId: 'private-2', kind: 'material', category: 'books', detail: '绘本 课外书', status: 'in_progress', createdAt: '2026-08-03T00:00:00.000Z' },
          { studentId: 'private-3', kind: 'teaching', category: 'english', detail: '英语口语 老师', status: 'resolved', createdAt: '2026-07-01T00:00:00.000Z' },
        ]
      },
      async countAccountsByRole() { return { student: 3, teacher: 1 } },
    },
    clock: () => new Date('2026-08-29T00:00:00.000Z'),
  })

  const dashboard = await service.getDashboard({ accountId: 'admin-1', role: 'project_admin' })
  assert.equal(dashboard.needs.material.total, 2)
  assert.equal(dashboard.needs.teaching.total, 1)
  assert.deepEqual(dashboard.needs.material.categories[0], { key: 'books', count: 2 })
  assert.equal(JSON.stringify(dashboard).includes('private-1'), false)
  assert.equal(dashboard.insight.participantCount, 3)
  assert.equal(dashboard.insight.thisMonthCount, 2)
  assert.deepEqual(dashboard.insight.statusCounts, { pending: 1, in_progress: 1, resolved: 1 })
})

test('project administrator can update only an anonymous need group status', async () => {
  let update
  const service = createAdminService({ repository: { async updateNeedGroup(kind, category, data) { update = { kind, category, ...data }; return { updated: 2 } } } })
  const result = await service.setNeedGroupStatus({ accountId: 'admin-1', role: 'project_admin' }, { kind: 'material', category: 'books', status: 'in_progress' })
  assert.equal(result.updated, 2)
  assert.equal(update.status, 'in_progress')
  await assert.rejects(() => service.setNeedGroupStatus({ accountId: 'admin-1', role: 'project_admin' }, { kind: 'material', category: 'books', status: 'bad' }), (error) => error.code === 'VALIDATION_ERROR')
})

test('teacher cannot access project aggregate dashboard', async () => {
  const service = createAdminService({ repository: {} })
  await assert.rejects(
    () => service.getDashboard({ accountId: 'teacher-1', role: 'teacher' }),
    (error) => error.code === 'ADMIN_ONLY',
  )
})

test('project administrator creates a single-use teacher invite', async () => {
  let stored
  const service = createAdminService({
    repository: {
      async createTeacherInvite(invite) { stored = invite; return { _id: 'invite-1', ...invite } },
    },
    codeGenerator: () => 'STAR-8Q2M7K',
    hashCode: (code) => `hash:${code}`,
    clock: () => new Date('2026-08-29T00:00:00.000Z'),
  })

  const result = await service.createTeacherInvite({ accountId: 'admin-1', role: 'project_admin' })
  assert.equal(result.code, 'STAR-8Q2M7K')
  assert.equal(stored.code, undefined)
  assert.equal(stored.codeHash, 'hash:STAR-8Q2M7K')
  assert.equal(stored.status, 'active')
})

test('demo seed uses fictional accounts with a generated scrypt password', () => {
  const demoPassword = generateDemoPassword()
  const dataset = createDemoDataset('2026-08-29T00:00:00.000Z', demoPassword)
  assert.deepEqual(dataset.accounts.map((item) => item.data.username), ['demo_yuxi', 'demo_xiaoman', 'demo_xiaochuan', 'demo_teacher', 'demo_admin'])
  assert.equal(dataset.accounts.every((item) => item.data.isDemo), true)
  assert.match(demoPassword, /^GKS-[A-Za-z0-9_-]{16}$/)
  assert.notEqual(demoPassword, generateDemoPassword())
  assert.equal(createPasswordHasher().verify(demoPassword, dataset.accounts[0].data), true)
  assert.equal(JSON.stringify(dataset).includes(demoPassword), false)
})
