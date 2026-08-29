const test = require('node:test')
const assert = require('node:assert/strict')

const {
  REQUIRED_COLLECTIONS,
  createDatabaseBootstrap,
} = require('../../cloudfunctions/authService/database-bootstrap')

test('first request creates every required collection once', async () => {
  const created = []
  const ensureDatabase = createDatabaseBootstrap({
    async createCollection(name) {
      created.push(name)
    },
  })

  await ensureDatabase()
  await ensureDatabase()

  assert.deepEqual(created.sort(), [...REQUIRED_COLLECTIONS].sort())
})

test('existing collections are treated as initialized', async () => {
  const ensureDatabase = createDatabaseBootstrap({
    async createCollection() {
      const error = new Error('collection already exists')
      error.errCode = -502005
      throw error
    },
  })

  await assert.doesNotReject(() => ensureDatabase())
})

test('unexpected bootstrap failure can be retried', async () => {
  let attempts = 0
  const ensureDatabase = createDatabaseBootstrap({
    async createCollection() {
      attempts += 1
      if (attempts === 1) throw new Error('temporary network failure')
    },
  }, ['accounts'])

  await assert.rejects(() => ensureDatabase(), /temporary network failure/)
  await assert.doesNotReject(() => ensureDatabase())
  assert.equal(attempts, 2)
})
