const assert = require('node:assert/strict')
const test = require('node:test')

const { createMemoryService } = require('../../cloudfunctions/memoryService/service')

test('lists only active memories for current student and supports soft deletion', async () => {
  let deleted
  const service = createMemoryService({
    repository: {
      async listActive(userId) {
        assert.equal(userId, 'student-1')
        return [{ _id: 'memory-1', type: 'interest', content: '喜欢足球' }]
      },
      async findOwned(userId, memoryId) {
        return userId === 'student-1' && memoryId === 'memory-1' ? { _id: memoryId } : null
      },
      async softDelete(memoryId, updates) { deleted = { memoryId, ...updates }; return deleted },
    },
    clock: () => '2026-08-28T12:00:00.000Z',
  })

  assert.equal((await service.listMemories('student-1')).length, 1)
  const result = await service.deleteMemory('student-1', 'memory-1')
  assert.equal(result.status, 'deleted')
  assert.equal(deleted.memoryId, 'memory-1')
})

test('cannot delete another student memory', async () => {
  const service = createMemoryService({
    repository: { async findOwned() { return null } },
  })
  await assert.rejects(
    () => service.deleteMemory('student-2', 'memory-1'),
    (error) => error.code === 'MEMORY_NOT_FOUND',
  )
})
