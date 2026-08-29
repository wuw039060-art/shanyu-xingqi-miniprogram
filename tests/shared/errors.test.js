const assert = require('node:assert/strict')
const test = require('node:test')

const { AppError, toPublicError } = require('../../cloudfunctions/shared/errors')

test('returns a safe public error for an expected application error', () => {
  const result = toPublicError(new AppError('EMPTY_MESSAGE', '先说点什么吧。'))

  assert.deepEqual(result, {
    ok: false,
    error: { code: 'EMPTY_MESSAGE', message: '先说点什么吧。' },
  })
})

test('does not expose unexpected internal error messages', () => {
  const result = toPublicError(new Error('MODEL_API_KEY=secret-value'))

  assert.deepEqual(result, {
    ok: false,
    error: { code: 'INTERNAL_ERROR', message: '小星刚刚走神了，请稍后再试。' },
  })
})

