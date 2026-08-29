const assert = require('node:assert/strict')
const test = require('node:test')

const { requireOpenId } = require('../../cloudfunctions/shared/identity')

test('returns OPENID from trusted cloud context', () => {
  assert.equal(requireOpenId(() => ({ OPENID: 'wx-openid-1' })), 'wx-openid-1')
})

test('rejects missing OPENID instead of accepting a client identity', () => {
  assert.throws(
    () => requireOpenId(() => ({ APPID: 'app-id' })),
    (error) => error.code === 'UNAUTHENTICATED',
  )
})

