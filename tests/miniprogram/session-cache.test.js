const assert = require('node:assert/strict')
const test = require('node:test')

let cacheModule = {}
try {
  cacheModule = require('../../miniprogram/utils/session-cache')
} catch (_) {
  cacheModule = {}
}

test('a valid public session can be reused to avoid a redundant login-status request', () => {
  assert.equal(typeof cacheModule.createSessionCache, 'function')
  const values = new Map()
  const cache = cacheModule.createSessionCache({
    getStorageSync(key) { return values.get(key) },
    setStorageSync(key, value) { values.set(key, value) },
    removeStorageSync(key) { values.delete(key) },
  })

  cache.write({ accountId: 'teacher-1', role: 'teacher', displayName: '王老师' })
  assert.deepEqual(cache.read(), { accountId: 'teacher-1', role: 'teacher', displayName: '王老师' })
  cache.clear()
  assert.equal(cache.read(), null)
})

test('invalid cached data is ignored', () => {
  assert.equal(typeof cacheModule.createSessionCache, 'function')
  const cache = cacheModule.createSessionCache({
    getStorageSync() { return { accountId: '', role: 'teacher' } },
    setStorageSync() {},
    removeStorageSync() {},
  })
  assert.equal(cache.read(), null)
})
