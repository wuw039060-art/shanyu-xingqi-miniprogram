const { AppError } = require('./lib/errors')

function createMemoryService({ repository, clock = () => new Date().toISOString() }) {
  return {
    async listMemories(userId) {
      return repository.listActive(userId)
    },

    async deleteMemory(userId, memoryId) {
      if (!memoryId) throw new AppError('MEMORY_NOT_FOUND', '这条记忆不存在。')
      const memory = await repository.findOwned(userId, memoryId)
      if (!memory) throw new AppError('MEMORY_NOT_FOUND', '这条记忆不存在或已被删除。')
      return repository.softDelete(memoryId, {
        status: 'deleted',
        deletedAt: clock(),
        updatedAt: clock(),
      })
    },
  }
}

module.exports = { createMemoryService }
