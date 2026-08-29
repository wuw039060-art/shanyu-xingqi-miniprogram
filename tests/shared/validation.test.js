const assert = require('node:assert/strict')
const test = require('node:test')

const { validateMessage, validateProfile } = require('../../cloudfunctions/shared/validation')

test('rejects blank chat content', () => {
  assert.throws(
    () => validateMessage({ content: '  ', type: 'text' }),
    (error) => error.code === 'EMPTY_MESSAGE',
  )
})

test('rejects chat content longer than 2000 characters', () => {
  assert.throws(
    () => validateMessage({ content: '星'.repeat(2001), type: 'text' }),
    (error) => error.code === 'MESSAGE_TOO_LONG',
  )
})

test('normalizes a valid voice transcription message', () => {
  assert.deepEqual(validateMessage({ content: '  今天挺开心  ', type: 'voice_text' }), {
    content: '今天挺开心',
    type: 'voice_text',
  })
})

test('rejects profile without nickname, school or grade', () => {
  assert.throws(
    () => validateProfile({ nickname: '', grade: '' }),
    (error) => error.code === 'INVALID_PROFILE',
  )
})

test('normalizes profile and keeps optional school and class fields', () => {
  assert.deepEqual(
    validateProfile({
      nickname: '  小雨 ',
      school: ' 山溪小学 ',
      grade: '六年级',
      className: ' 一班 ',
      avatarUrl: 'cloud://env/avatar.jpg',
    }),
    {
      nickname: '小雨',
      school: '山溪小学',
      grade: '六年级',
      className: '一班',
      avatarUrl: 'cloud://env/avatar.jpg',
    },
  )
})
