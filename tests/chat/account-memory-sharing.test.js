const assert = require('node:assert/strict')
const test = require('node:test')
const { createChatRepository } = require('../../cloudfunctions/chatService/repository')

test('relevant memories are queried by account instead of conversation', async () => {
  let memoryCriteria = null
  const chain = {
    orderBy() { return this },
    limit() { return this },
    async get() { return { data: [] } },
  }
  const db = {
    command: {},
    collection(name) {
      if (name !== 'memories') return { where: () => chain }
      return {
        where(criteria) {
          memoryCriteria = criteria
          return chain
        },
      }
    },
  }

  const repository = createChatRepository(db)
  await repository.listRelevantMemories('student-1', '篮球', 5)

  assert.deepEqual(memoryCriteria, { userId: 'student-1', status: 'active' })
  assert.equal(Object.hasOwn(memoryCriteria, 'conversationId'), false)
})

